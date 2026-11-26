"""Задача составления расписания занятий (Course Timetabling).

Каждому занятию (лекции, семинару, лабораторной) нужно назначить время
(день + пара) и аудиторию. Хромосома — вектор целых чисел длиной
«число занятий»; ген i кодирует пару (временной слот, аудитория) занятия i:

    gene = slot * rooms_count + room

Такое кодирование не требует ремонта хромосом: любой ген из диапазона
[0, slots_count * rooms_count) — допустимое назначение, а все ограничения
(вместимость, тип аудитории, накладки) учитываются штрафами в фитнесе.
"""
from dataclasses import dataclass, field
from typing import List, Tuple

import numpy as np

from shared.types import TChromosome


LECTURE, SEMINAR, LAB = "lecture", "seminar", "lab"
LECTURE_HALL, SEMINAR_ROOM, COMPUTER_LAB = "lecture_hall", "seminar_room", "computer_lab"

# Типы аудиторий, в которых можно проводить занятие данного типа
ROOM_TYPES_FOR_CLASS = {
    LECTURE: (LECTURE_HALL,),
    SEMINAR: (SEMINAR_ROOM,),
    LAB: (COMPUTER_LAB,),
}

CLASS_TYPE_SHORT = {LECTURE: "Л", SEMINAR: "С", LAB: "ЛР"}
CLASS_TYPE_NAMES = {LECTURE: "лекция", SEMINAR: "семинар", LAB: "лабораторная"}

DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт"]
SLOT_TIMES = ["08:30", "10:15", "12:00", "13:45", "15:30"]


@dataclass(frozen=True)
class Room:
    name: str
    capacity: int
    room_type: str


@dataclass(frozen=True)
class Group:
    name: str
    size: int


@dataclass(frozen=True)
class Teacher:
    name: str
    # Дни недели (индексы в DAYS), в которые преподаватель не может вести занятия
    unavailable_days: Tuple[int, ...] = ()


@dataclass(frozen=True)
class CourseClass:
    subject: str
    class_type: str
    teacher: int                # индекс преподавателя
    groups: Tuple[int, ...]     # индексы групп, посещающих занятие (поток)


@dataclass
class TimetablingProblem:
    rooms: List[Room]
    groups: List[Group]
    teachers: List[Teacher]
    classes: List[CourseClass]
    days: List[str] = field(default_factory=lambda: list(DAYS))
    slot_times: List[str] = field(default_factory=lambda: list(SLOT_TIMES))

    @property
    def days_count(self) -> int:
        return len(self.days)

    @property
    def slots_per_day(self) -> int:
        return len(self.slot_times)

    @property
    def slots_count(self) -> int:
        return self.days_count * self.slots_per_day

    @property
    def rooms_count(self) -> int:
        return len(self.rooms)

    @property
    def classes_count(self) -> int:
        return len(self.classes)

    @property
    def genes_count(self) -> int:
        """Число различных значений гена (слот × аудитория)."""
        return self.slots_count * self.rooms_count

    def class_size(self, class_idx: int) -> int:
        """Число студентов на занятии — суммарный размер групп потока."""
        return sum(self.groups[g].size for g in self.classes[class_idx].groups)

    def class_sizes(self) -> np.ndarray:
        return np.array([self.class_size(i) for i in range(self.classes_count)])

    def room_type_ok(self) -> np.ndarray:
        """Матрица (занятия, аудитории): тип аудитории подходит занятию."""
        return np.array([
            [room.room_type in ROOM_TYPES_FOR_CLASS[cls.class_type] for room in self.rooms]
            for cls in self.classes
        ], dtype=bool)

    def room_capacity_ok(self) -> np.ndarray:
        """Матрица (занятия, аудитории): аудитория вмещает всех студентов."""
        capacities = np.array([room.capacity for room in self.rooms])
        return self.class_sizes()[:, None] <= capacities[None, :]

    def suitable_rooms(self) -> np.ndarray:
        """Матрица (занятия, аудитории): аудитория подходит и по типу, и по вместимости."""
        return self.room_type_ok() & self.room_capacity_ok()

    def teacher_unavailable(self) -> np.ndarray:
        """Матрица (преподаватели, слоты): преподаватель недоступен в этот слот."""
        mask = np.zeros((len(self.teachers), self.slots_count), dtype=bool)
        for t_idx, teacher in enumerate(self.teachers):
            for day in teacher.unavailable_days:
                start = day * self.slots_per_day
                mask[t_idx, start:start + self.slots_per_day] = True
        return mask

    def encode(self, slots: np.ndarray, rooms: np.ndarray) -> np.ndarray:
        return np.asarray(slots) * self.rooms_count + np.asarray(rooms)

    def decode(self, chromosome: TChromosome) -> Tuple[np.ndarray, np.ndarray]:
        """Возвращает (слоты, аудитории) для каждого занятия."""
        genes = np.asarray(chromosome, dtype=np.intp)
        return genes // self.rooms_count, genes % self.rooms_count

    def random_chromosomes(self, count: int) -> np.ndarray:
        """Случайная начальная популяция.

        Время выбирается равномерно, аудитория — среди подходящих занятию
        по типу и вместимости (если таких нет — среди всех).
        """
        suitable = self.suitable_rooms()
        suitable[~suitable.any(axis=1)] = True

        slots = np.random.randint(0, self.slots_count, size=(count, self.classes_count))
        rooms = np.empty_like(slots)
        for class_idx in range(self.classes_count):
            allowed = np.flatnonzero(suitable[class_idx])
            rooms[:, class_idx] = np.random.choice(allowed, size=count)
        return self.encode(slots, rooms)

    def slot_name(self, slot: int) -> str:
        day, pair = divmod(int(slot), self.slots_per_day)
        return f"{self.days[day]} {self.slot_times[pair]}"


def generate_problem() -> TimetablingProblem:
    """Учебный пример: два потока по три группы, 8 аудиторий, 8 преподавателей.

    Лекции читаются потоку целиком (≈80 человек) и помещаются только в
    большую лекционную аудиторию; семинары и лабораторные проводятся
    у каждой группы отдельно в аудиториях соответствующего типа.
    """
    rooms = [
        Room("101", 120, LECTURE_HALL),
        Room("102", 60, LECTURE_HALL),
        Room("201", 30, SEMINAR_ROOM),
        Room("202", 30, SEMINAR_ROOM),
        Room("203", 26, SEMINAR_ROOM),
        Room("204", 24, SEMINAR_ROOM),
        Room("301", 30, COMPUTER_LAB),
        Room("302", 25, COMPUTER_LAB),
    ]

    groups = [
        Group("ИВТ-21", 25), Group("ИВТ-22", 28), Group("ИВТ-23", 24),
        Group("ПМИ-21", 22), Group("ПМИ-22", 26), Group("ПМИ-23", 30),
    ]
    streams = [(0, 1, 2), (3, 4, 5)]

    teachers = [
        Teacher("Иванов И.И.", unavailable_days=(0,)),     # 0: матанализ (лекции), не работает в Пн
        Teacher("Петров П.П."),                            # 1: программирование (лекции)
        Teacher("Сидорова А.А."),                          # 2: матанализ (семинары)
        Teacher("Кузнецов К.К.", unavailable_days=(4,)),   # 3: программирование (лабы), не работает в Пт
        Teacher("Смирнова Е.В."),                          # 4: английский
        Teacher("Попов Д.С."),                             # 5: физика
        Teacher("Волкова О.Н.", unavailable_days=(2,)),    # 6: дискретная математика, не работает в Ср
        Teacher("Морозов А.В."),                           # 7: машинное обучение (факультатив)
    ]

    classes: List[CourseClass] = []
    for stream in streams:
        # Лекции потоку
        classes += [
            CourseClass("Матанализ", LECTURE, 0, stream),
            CourseClass("Матанализ", LECTURE, 0, stream),
            CourseClass("Программирование", LECTURE, 1, stream),
            CourseClass("Физика", LECTURE, 5, stream),
            CourseClass("Дискр. матем.", LECTURE, 6, stream),
        ]
        # Практические занятия каждой группе
        for group in stream:
            classes += [
                CourseClass("Матанализ", SEMINAR, 2, (group,)),
                CourseClass("Программирование", LAB, 3, (group,)),
                CourseClass("Англ. язык", SEMINAR, 4, (group,)),
                CourseClass("Физика", SEMINAR, 5, (group,)),
                CourseClass("Дискр. матем.", SEMINAR, 6, (group,)),
            ]

    # Факультатив для сводной группы из двух потоков (47 человек) — помещается в 102-ю
    classes.append(CourseClass("Маш. обучение", LECTURE, 7, (0, 3)))

    return TimetablingProblem(rooms, groups, teachers, classes)


def format_group_timetables(problem: TimetablingProblem, chromosome: TChromosome) -> str:
    """Текстовое расписание каждой группы: строки — пары, столбцы — дни."""
    slots, rooms = problem.decode(chromosome)
    width = 26
    lines: List[str] = []

    for g_idx, group in enumerate(problem.groups):
        grid = [[[] for _ in range(problem.days_count)] for _ in range(problem.slots_per_day)]
        for c_idx, cls in enumerate(problem.classes):
            if g_idx not in cls.groups:
                continue
            day, pair = divmod(int(slots[c_idx]), problem.slots_per_day)
            grid[pair][day].append(
                f"{cls.subject} ({CLASS_TYPE_SHORT[cls.class_type]}) {problem.rooms[rooms[c_idx]].name}")

        lines.append(f"\nГруппа {group.name} ({group.size} чел.)")
        lines.append("       | " + " | ".join(d.ljust(width) for d in problem.days))
        lines.append("-" * (9 + (width + 3) * problem.days_count))
        for pair in range(problem.slots_per_day):
            cells = []
            for day in range(problem.days_count):
                entries = grid[pair][day]
                text = " / ".join(entries)
                if len(entries) > 1:
                    text = "!! " + text  # накладка у группы
                cells.append(text[:width].ljust(width))
            lines.append(f"{problem.slot_times[pair]}  | " + " | ".join(cells))

    return "\n".join(lines)


def format_class_list(problem: TimetablingProblem, chromosome: TChromosome) -> str:
    """Список занятий с назначенным временем и аудиторией (по времени)."""
    slots, rooms = problem.decode(chromosome)
    lines = [f"{'#':>3}  {'Занятие':<32} {'Группы':<24} {'Чел.':>4}  "
             f"{'Ауд.':<5} {'Мест':>4}  {'Время':<9} Преподаватель"]
    for c_idx in np.lexsort((rooms, slots)):
        cls = problem.classes[c_idx]
        room = problem.rooms[rooms[c_idx]]
        groups = ", ".join(problem.groups[g].name for g in cls.groups)
        title = f"{cls.subject} ({CLASS_TYPE_NAMES[cls.class_type]})"
        lines.append(
            f"{c_idx:>3}  {title:<32} {groups:<24} {problem.class_size(c_idx):>4}  "
            f"{room.name:<5} {room.capacity:>4}  {problem.slot_name(slots[c_idx]):<9} "
            f"{problem.teachers[cls.teacher].name}")
    return "\n".join(lines)
