from typing import Dict

import numpy as np

from resolvers.timetabling.timetabling import TimetablingProblem


def _count_clashes(keys: np.ndarray) -> np.ndarray:
    """Число «лишних» занятий с совпадающим ключом в каждой строке.

    Если k занятий претендуют на один ресурс (аудитория/преподаватель/группа
    в один слот), это k - 1 накладок.
    """
    if keys.shape[1] < 2:
        return np.zeros(len(keys), dtype=np.int64)
    sorted_keys = np.sort(keys, axis=1)
    return (sorted_keys[:, 1:] == sorted_keys[:, :-1]).sum(axis=1)


class TimetablingFitness:
    """Фитнес расписания для пакета хромосом (чем больше, тем лучше).

    fitness = -(hard_weight * жёсткие_нарушения + мягкие_штрафы)

    Жёсткие ограничения (расписание допустимо, только если их 0):
      * room_clashes        — два занятия в одной аудитории в одно время;
      * teacher_clashes     — преподаватель ведёт два занятия одновременно;
      * group_clashes       — у группы два занятия одновременно;
      * room_capacity       — аудитория меньше, чем число студентов;
      * room_type           — тип аудитории не подходит занятию
                              (лекция — в лекционной, лаба — в компьютерном классе);
      * teacher_unavailable — занятие в день, когда преподаватель недоступен.

    Мягкие ограничения (желательные свойства):
      * group_gaps          — «окна» между парами у групп;
      * group_overload      — больше max_classes_per_day пар в день у группы;
      * late_classes        — занятия на последней паре дня.
    """

    HARD = ("room_clashes", "teacher_clashes", "group_clashes",
            "room_capacity", "room_type", "teacher_unavailable")
    SOFT = ("group_gaps", "group_overload", "late_classes")

    def __init__(self, problem: TimetablingProblem,
                 hard_weight: float = 1000.0,
                 max_classes_per_day: int = 3):
        self.problem = problem
        self.hard_weight = hard_weight
        self.max_classes_per_day = max_classes_per_day

        self.rooms_count = problem.rooms_count
        self.slots_count = problem.slots_count
        self.days_count = problem.days_count
        self.slots_per_day = problem.slots_per_day
        self.groups_count = len(problem.groups)
        self.class_range = np.arange(problem.classes_count)

        self.bad_capacity = ~problem.room_capacity_ok()
        self.bad_type = ~problem.room_type_ok()
        self.class_teacher = np.array([c.teacher for c in problem.classes], dtype=np.intp)
        self.teacher_unavailable_mask = problem.teacher_unavailable()

        # Пары (занятие, группа): поточное занятие учитывается у каждой группы
        pairs = [(c_idx, g_idx) for c_idx, cls in enumerate(problem.classes)
                 for g_idx in cls.groups]
        self.pair_class = np.array([p[0] for p in pairs], dtype=np.intp)
        self.pair_group = np.array([p[1] for p in pairs], dtype=np.intp)

    def violations(self, chromosomes: np.ndarray) -> Dict[str, np.ndarray]:
        """Число нарушений каждого вида для каждой хромосомы пакета."""
        genes = np.atleast_2d(np.asarray(chromosomes, dtype=np.intp))
        population_size = len(genes)
        slots = genes // self.rooms_count
        rooms = genes % self.rooms_count
        group_slots = slots[:, self.pair_class]

        result = {
            # Ген уже однозначно кодирует пару (слот, аудитория)
            "room_clashes": _count_clashes(genes),
            "teacher_clashes": _count_clashes(
                self.class_teacher[None, :] * self.slots_count + slots),
            "group_clashes": _count_clashes(
                self.pair_group[None, :] * self.slots_count + group_slots),
            "room_capacity": self.bad_capacity[self.class_range[None, :], rooms].sum(axis=1),
            "room_type": self.bad_type[self.class_range[None, :], rooms].sum(axis=1),
            "teacher_unavailable": self.teacher_unavailable_mask[
                self.class_teacher[None, :], slots].sum(axis=1),
        }

        # Занятость групп: (особи, группы, дни, пары)
        flat = (np.arange(population_size)[:, None] * self.groups_count
                + self.pair_group[None, :]) * self.slots_count + group_slots
        occupied = np.zeros(population_size * self.groups_count * self.slots_count, dtype=bool)
        occupied[flat.ravel()] = True
        occupied = occupied.reshape(population_size, self.groups_count,
                                    self.days_count, self.slots_per_day)

        per_day = occupied.sum(axis=3)
        first = occupied.argmax(axis=3)
        last = self.slots_per_day - 1 - occupied[..., ::-1].argmax(axis=3)
        gaps = np.where(per_day > 0, last - first + 1 - per_day, 0)

        result["group_gaps"] = gaps.sum(axis=(1, 2))
        result["group_overload"] = np.clip(
            per_day - self.max_classes_per_day, 0, None).sum(axis=(1, 2))
        result["late_classes"] = (
            slots % self.slots_per_day == self.slots_per_day - 1).sum(axis=1)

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
