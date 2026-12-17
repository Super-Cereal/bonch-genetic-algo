from typing import Dict

import numpy as np

from resolvers.timetabling.timetabling import TimetablingProblem


def _count_clashes(keys: np.ndarray) -> np.ndarray:
    """Число «лишних» вхождений с совпадающим ключом в каждой строке.

    Если k занятий претендуют на один ресурс (аудитория/преподаватель/группа
    в один слот цикла), это k - 1 накладок.
    """
    if keys.shape[1] < 2:
        return np.zeros(len(keys), dtype=np.int64)
    sorted_keys = np.sort(keys, axis=1)
    return (sorted_keys[:, 1:] == sorted_keys[:, :-1]).sum(axis=1)


class TimetablingFitness:
    """Фитнес расписания для пакета хромосом (чем больше, тем лучше).

    fitness = -(hard_weight * жёсткие_нарушения + мягкие_штрафы)

    Ген — встреча (постоянное место занятия в сетке); у занятия их
    столько, сколько нужно для его объёма в часах. Расписание строится на
    цикл четная/нечетная: еженедельная встреча занимает слот в обеих
    неделях цикла, встреча раз в две недели — только в своей. Накладки
    считаются по неделям цикла.

    Жёсткие ограничения (расписание допустимо, только если их 0):
      * room_clashes        — два занятия в одной аудитории в одно время;
      * teacher_clashes     — преподаватель ведёт два занятия одновременно;
      * group_clashes       — у группы два занятия одновременно;
      * room_capacity       — аудитория меньше, чем число студентов (на встречу);
      * room_type           — тип аудитории не подходит занятию (на встречу);
      * teacher_unavailable — встреча в день, когда преподаватель недоступен;
      * term_shortfall      — все встречи занятия вместе дают за семестр
                              меньше учебных дат, чем нужно пар (праздники,
                              начало/конец семестра посреди недели).

    Мягкие ограничения (желательные свойства, по неделям цикла):
      * group_gaps          — «окна» между парами у групп;
      * group_overload      — больше max_classes_per_day пар в день у группы;
      * group_underload     — меньше min_classes_per_day пар в день у группы;
      * late_classes        — занятия на последней паре дня.
    """

    HARD = ("room_clashes", "teacher_clashes", "group_clashes",
            "room_capacity", "room_type", "teacher_unavailable", "term_shortfall")
    SOFT = ("group_gaps", "group_overload", "group_underload", "late_classes")

    def __init__(self, problem: TimetablingProblem,
                 hard_weight: float = 1000.0,
                 max_classes_per_day: int = 3,
                 min_classes_per_day: int = 2):
        self.problem = problem
        self.hard_weight = hard_weight
        self.max_classes_per_day = max_classes_per_day
        self.min_classes_per_day = min_classes_per_day

        self.rooms_count = problem.rooms_count
        self.slots_count = problem.slots_count
        self.cycle_slots = problem.cycle_slots_count
        self.cycle_days = problem.cycle_weeks * problem.days_count
        self.slots_per_day = problem.slots_per_day
        self.groups_count = len(problem.groups)
        self.meeting_range = np.arange(problem.meetings_count)
        self.meeting_class = problem.meeting_class()

        # Свойства занятия, развёрнутые на его встречи
        self.bad_capacity = ~problem.room_capacity_ok()[self.meeting_class]
        self.bad_type = ~problem.room_type_ok()[self.meeting_class]
        class_teacher = np.array([c.teacher for c in problem.classes], dtype=np.intp)
        self.meeting_teacher = class_teacher[self.meeting_class]
        self.teacher_unavailable_mask = problem.teacher_unavailable()
        self.class_pairs = problem.class_pairs()
        self.available = problem.available_dates()
        # (встречи, занятия): суммирование дат встреч по занятиям одним умножением
        self.meeting_to_class = np.zeros((problem.meetings_count, problem.classes_count), dtype=np.int64)
        self.meeting_to_class[self.meeting_range, self.meeting_class] = 1

        # Вхождения встреч в цикл (еженедельная — в каждую неделю цикла)
        self.occ_meeting, self.occ_offset, self.occ_weekly = problem.occurrences()
        self.occ_teacher = self.meeting_teacher[self.occ_meeting]

        # Пары (вхождение, группа): поточное занятие учитывается у каждой группы
        pairs = [(o_idx, g_idx) for o_idx, m_idx in enumerate(self.occ_meeting)
                 for g_idx in problem.classes[problem.meetings[m_idx].class_idx].groups]
        self.pair_occ = np.array([p[0] for p in pairs], dtype=np.intp)
        self.pair_group = np.array([p[1] for p in pairs], dtype=np.intp)

    def violations(self, chromosomes: np.ndarray) -> Dict[str, np.ndarray]:
        """Число нарушений каждого вида для каждой хромосомы пакета."""
        genes = np.atleast_2d(np.asarray(chromosomes, dtype=np.intp))
        population_size = len(genes)
        slots = genes // self.rooms_count
        rooms = genes % self.rooms_count
        week_slots = slots % self.slots_count

        # Слот цикла каждого вхождения
        occ_slots = np.where(self.occ_weekly[None, :],
                             week_slots[:, self.occ_meeting] + self.occ_offset[None, :],
                             slots[:, self.occ_meeting])
        occ_rooms = rooms[:, self.occ_meeting]
        # Сколько учебных дат дают все встречи каждого занятия
        class_dates = self.available[self.meeting_range[None, :], slots] @ self.meeting_to_class
        group_slots = occ_slots[:, self.pair_occ]

        result = {
            "room_clashes": _count_clashes(occ_rooms * self.cycle_slots + occ_slots),
            "teacher_clashes": _count_clashes(
                self.occ_teacher[None, :] * self.cycle_slots + occ_slots),
            "group_clashes": _count_clashes(
                self.pair_group[None, :] * self.cycle_slots + group_slots),
            "room_capacity": self.bad_capacity[self.meeting_range[None, :], rooms].sum(axis=1),
            "room_type": self.bad_type[self.meeting_range[None, :], rooms].sum(axis=1),
            "teacher_unavailable": self.teacher_unavailable_mask[
                self.meeting_teacher[None, :], week_slots].sum(axis=1),
            "term_shortfall": np.clip(self.class_pairs[None, :] - class_dates, 0, None).sum(axis=1),
        }

        # Занятость групп: (особи, группы, дни цикла, пары)
        flat = (np.arange(population_size)[:, None] * self.groups_count
                + self.pair_group[None, :]) * self.cycle_slots + group_slots
        occupied = np.zeros(population_size * self.groups_count * self.cycle_slots, dtype=bool)
        occupied[flat.ravel()] = True
        occupied = occupied.reshape(population_size, self.groups_count,
                                    self.cycle_days, self.slots_per_day)

        per_day = occupied.sum(axis=3)
        first = occupied.argmax(axis=3)
        last = self.slots_per_day - 1 - occupied[..., ::-1].argmax(axis=3)
        gaps = np.where(per_day > 0, last - first + 1 - per_day, 0)

        result["group_gaps"] = gaps.sum(axis=(1, 2))
        result["group_overload"] = np.clip(
            per_day - self.max_classes_per_day, 0, None).sum(axis=(1, 2))
        result["group_underload"] = np.where(
            per_day > 0,
            np.clip(self.min_classes_per_day - per_day, 0, None),
            0,
        ).sum(axis=(1, 2))
        result["late_classes"] = (
            occ_slots % self.slots_per_day == self.slots_per_day - 1).sum(axis=1)

        return result

    def penalties(self, chromosomes: np.ndarray):
        """Возвращает (жёсткие нарушения, мягкие штрафы) для пакета хромосом."""
        violations = self.violations(chromosomes)
        hard = sum(violations[name] for name in self.HARD)
        soft = sum(violations[name] for name in self.SOFT)
        return hard, soft

    def __call__(self, chromosomes: np.ndarray) -> np.ndarray:
        hard, soft = self.penalties(chromosomes)
        return -(self.hard_weight * hard + soft).astype(float)
