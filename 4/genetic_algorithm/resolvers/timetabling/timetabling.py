"""Задача составления расписания занятий (Course Timetabling) на семестр.

У каждого занятия (лекции, семинара, лабораторной) задан объём в
академических часах за семестр; одна пара — 2 академических часа. Объём
переводится во «встречи» — постоянные места в недельной сетке:

  * встреча каждую неделю даёт около W пар за семестр из W недель;
  * встреча раз в две недели (числитель или знаменатель) — около W/2.

Например, при 17 неделях 32 ч (16 пар) — одна еженедельная встреча,
16 ч (8 пар) — одна раз в две недели, 72 ч (36 пар) — две еженедельные
и одна раз в две недели, 144 ч (72 пары) — четыре еженедельные и одна
раз в две недели.

Каждой встрече нужно назначить время (день + пара) и аудиторию. Расписание
строится на двухнедельный цикл «числитель/знаменатель» и затем
разворачивается в календарь семестра: даты всех встреч занятия
упорядочиваются, и берутся первые столько, сколько нужно пар.

Хромосома — вектор целых чисел длиной «число встреч»; ген i кодирует
пару (слот цикла, аудитория) встречи i:

    gene = cycle_slot * rooms_count + room,
    cycle_slot = week_of_cycle * slots_per_week + day * slots_per_day + pair

Для еженедельной встречи неделя цикла не важна (встреча идёт в обе).
Такое кодирование не требует ремонта хромосом: любой ген из диапазона
[0, genes_count) — допустимое назначение, а ограничения учитываются
штрафами в фитнесе.

Если семестр не задан (term=None), у каждого занятия одна еженедельная
встреча и задача сводится к одной типовой неделе.
"""
import math
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Dict, Iterable, List, Optional, Tuple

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

# Одна пара — два академических часа
ACADEMIC_HOURS_PER_PAIR = 2

# Периодичность встречи
WEEKLY, BIWEEKLY = "weekly", "biweekly"
# Повторение в цикле: каждую неделю / по нечётным (числитель) / по чётным (знаменатель)
RECURRENCE_WEEKLY, RECURRENCE_ODD, RECURRENCE_EVEN = "weekly", "odd", "even"
RECURRENCE_SHORT = {RECURRENCE_WEEKLY: "", RECURRENCE_ODD: "чис.", RECURRENCE_EVEN: "зн."}
CYCLE_WEEK_NAMES = ("Числитель", "Знаменатель")

DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт"]
SLOT_TIMES = ["08:30", "10:15", "12:00", "13:45", "15:30"]

# Число дат, когда семестр не задан: ограничение по датам не действует
_UNLIMITED = 10 ** 6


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
    hours: int = 32             # академических часов за семестр

    @property
    def pairs(self) -> int:
        """Сколько пар нужно провести за семестр."""
        return math.ceil(self.hours / ACADEMIC_HOURS_PER_PAIR)


@dataclass(frozen=True)
class Meeting:
    """Постоянное место занятия в недельной сетке (то, что размещает алгоритм)."""
    class_idx: int
    frequency: str              # WEEKLY или BIWEEKLY


@dataclass(frozen=True)
class Term:
    """Учебный семестр: даты начала и конца и праздничные (неучебные) дни.

    Недели считаются с понедельника недели, на которую приходится start;
    первая неделя — числитель, вторая — знаменатель и т. д.
    """
    name: str
    start: date
    end: date
    holidays: Tuple[date, ...] = ()

    @property
    def first_monday(self) -> date:
        return self.start - timedelta(days=self.start.weekday())

    @property
    def weeks_count(self) -> int:
        return (self.end - self.first_monday).days // 7 + 1

    @property
    def pairs_per_biweekly_meeting(self) -> int:
        """Сколько пар гарантированно даёт встреча раз в две недели (с запасом)."""
        return max(1, self.weeks_count // 2)

    def meeting_plan(self, pairs: int) -> Tuple[int, int]:
        """Сколько встреч нужно для pairs пар: (еженедельных, раз в две недели).

        Считаем в «полуставках» — встречах раз в две недели; две полуставки
        складываются в еженедельную встречу.
        """
        halves = math.ceil(pairs / self.pairs_per_biweekly_meeting)
        return halves // 2, halves % 2

    def date_of(self, week: int, day: int) -> date:
        return self.first_monday + timedelta(weeks=week, days=day)

    def is_teaching_date(self, value: date) -> bool:
        return self.start <= value <= self.end and value not in self.holidays

    def teaching_dates(self, day: int, weeks: Iterable[int]) -> List[date]:
        dates = (self.date_of(week, day) for week in weeks)
        return [d for d in dates if self.is_teaching_date(d)]


@dataclass
class TimetablingProblem:
    rooms: List[Room]
    groups: List[Group]
    teachers: List[Teacher]
    classes: List[CourseClass]
    days: List[str] = field(default_factory=lambda: list(DAYS))
    slot_times: List[str] = field(default_factory=lambda: list(SLOT_TIMES))
    term: Optional[Term] = None

    def __post_init__(self):
        self.meetings: List[Meeting] = []
        for c_idx, cls in enumerate(self.classes):
            weekly, biweekly = (1, 0) if self.term is None else self.term.meeting_plan(cls.pairs)
            self.meetings += [Meeting(c_idx, WEEKLY)] * weekly
            self.meetings += [Meeting(c_idx, BIWEEKLY)] * biweekly

    # ---------- Размеры ----------

    @property
    def days_count(self) -> int:
        return len(self.days)

    @property
    def slots_per_day(self) -> int:
        return len(self.slot_times)

    @property
    def slots_count(self) -> int:
        """Слотов в одной неделе."""
        return self.days_count * self.slots_per_day

    @property
    def rooms_count(self) -> int:
        return len(self.rooms)

    @property
    def classes_count(self) -> int:
        return len(self.classes)

    @property
    def meetings_count(self) -> int:
        """Длина хромосомы."""
        return len(self.meetings)

    @property
    def cycle_weeks(self) -> int:
        """Длина цикла в неделях: 2, если есть встречи раз в две недели."""
        return 2 if any(m.frequency == BIWEEKLY for m in self.meetings) else 1

    @property
    def cycle_slots_count(self) -> int:
        return self.cycle_weeks * self.slots_count

    @property
    def genes_count(self) -> int:
        """Число различных значений гена (слот цикла × аудитория)."""
        return self.cycle_slots_count * self.rooms_count

    # ---------- Свойства занятий и встреч ----------

    def class_size(self, class_idx: int) -> int:
        """Число студентов на занятии — суммарный размер групп потока."""
        return sum(self.groups[g].size for g in self.classes[class_idx].groups)

    def class_sizes(self) -> np.ndarray:
        return np.array([self.class_size(i) for i in range(self.classes_count)])

    def class_pairs(self) -> np.ndarray:
        return np.array([cls.pairs for cls in self.classes], dtype=np.int64)

    def meeting_class(self) -> np.ndarray:
        return np.array([m.class_idx for m in self.meetings], dtype=np.intp)

    def meetings_of(self, class_idx: int) -> List[int]:
        return [m_idx for m_idx, m in enumerate(self.meetings) if m.class_idx == class_idx]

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

    def meeting_suitable_rooms(self) -> np.ndarray:
        """Матрица (встречи, аудитории) — подходящие аудитории для каждой встречи."""
        return self.suitable_rooms()[self.meeting_class()]

    def teacher_unavailable(self) -> np.ndarray:
        """Матрица (преподаватели, слоты недели): преподаватель недоступен в этот слот."""
        mask = np.zeros((len(self.teachers), self.slots_count), dtype=bool)
        for t_idx, teacher in enumerate(self.teachers):
            for day in teacher.unavailable_days:
                start = day * self.slots_per_day
                mask[t_idx, start:start + self.slots_per_day] = True
        return mask

    # ---------- Цикл числитель/знаменатель ----------

    def recurrence(self, meeting_idx: int, cycle_slot: int) -> str:
        if self.meetings[meeting_idx].frequency == WEEKLY:
            return RECURRENCE_WEEKLY
        return RECURRENCE_ODD if cycle_slot // self.slots_count == 0 else RECURRENCE_EVEN

    def occurrences(self) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Вхождения встреч в цикл: (индекс встречи, смещение недели, еженедельная ли).

        Еженедельная встреча при двухнедельном цикле даёт два вхождения
        (в числитель и в знаменатель), встреча раз в две недели — одно.
        """
        occ_meeting, occ_offset, occ_weekly = [], [], []
        for m_idx, meeting in enumerate(self.meetings):
            weekly = meeting.frequency == WEEKLY
            for week in (range(self.cycle_weeks) if weekly else range(1)):
                occ_meeting.append(m_idx)
                occ_offset.append(week * self.slots_count)
                occ_weekly.append(weekly)
        return (np.array(occ_meeting, dtype=np.intp),
                np.array(occ_offset, dtype=np.intp),
                np.array(occ_weekly, dtype=bool))

    def meeting_weeks(self, meeting_idx: int, cycle_slot: int) -> range:
        """Недели семестра, в которые проходит встреча."""
        assert self.term is not None
        if self.meetings[meeting_idx].frequency == WEEKLY:
            return range(self.term.weeks_count)
        return range(cycle_slot // self.slots_count, self.term.weeks_count, 2)

    def meeting_dates(self, meeting_idx: int, cycle_slot: int) -> List[date]:
        """Все учебные даты встречи в семестре."""
        assert self.term is not None
        day = (cycle_slot % self.slots_count) // self.slots_per_day
        return self.term.teaching_dates(day, self.meeting_weeks(meeting_idx, cycle_slot))

    def available_dates(self) -> np.ndarray:
        """Матрица (встречи, слоты цикла): сколько учебных дат даёт такой слот за семестр."""
        result = np.full((self.meetings_count, self.cycle_slots_count), _UNLIMITED, dtype=np.int64)
        if self.term is None:
            return result
        for m_idx in range(self.meetings_count):
            for cycle_slot in range(self.cycle_slots_count):
                result[m_idx, cycle_slot] = len(self.meeting_dates(m_idx, cycle_slot))
        return result

    # ---------- Кодирование ----------

    def encode(self, slots: np.ndarray, rooms: np.ndarray) -> np.ndarray:
        return np.asarray(slots) * self.rooms_count + np.asarray(rooms)

    def decode(self, chromosome: TChromosome) -> Tuple[np.ndarray, np.ndarray]:
        """Возвращает (слоты цикла, аудитории) для каждой встречи."""
        genes = np.asarray(chromosome, dtype=np.intp)
        return genes // self.rooms_count, genes % self.rooms_count

    def random_chromosomes(self, count: int) -> np.ndarray:
        """Случайная начальная популяция.

        Время выбирается равномерно, аудитория — среди подходящих занятию
        по типу и вместимости (если таких нет — среди всех).
        """
        suitable = self.meeting_suitable_rooms()
        suitable[~suitable.any(axis=1)] = True

        slots = np.random.randint(0, self.cycle_slots_count, size=(count, self.meetings_count))
        rooms = np.empty_like(slots)
        for m_idx in range(self.meetings_count):
            allowed = np.flatnonzero(suitable[m_idx])
            rooms[:, m_idx] = np.random.choice(allowed, size=count)
        return self.encode(slots, rooms)

    def slot_name(self, cycle_slot: int) -> str:
        day, pair = divmod(int(cycle_slot) % self.slots_count, self.slots_per_day)
        return f"{self.days[day]} {self.slot_times[pair]}"

    # ---------- Календарь семестра ----------

    def term_plan(self, chromosome: TChromosome) -> List[Dict]:
        """Разворачивает решение в даты семестра.

        Для каждого занятия: его встречи, список пар (дата, встреча) в
        хронологическом порядке — не больше нужного числа — и нехватка:
        сколько пар не поместилось из-за праздников и границ семестра.
        """
        slots, _ = self.decode(chromosome)
        plan = []
        for c_idx, cls in enumerate(self.classes):
            meetings = self.meetings_of(c_idx)
            entry = {"meetings": meetings, "sessions": [], "shortfall": 0}
            if self.term is not None:
                candidates = sorted(
                    (d, int(slots[m]) % self.slots_per_day, m)
                    for m in meetings for d in self.meeting_dates(m, int(slots[m])))
                entry["sessions"] = [(d, m) for d, _, m in candidates[:cls.pairs]]
                entry["shortfall"] = max(0, cls.pairs - len(candidates))
            plan.append(entry)
        return plan


def autumn_term_2026() -> Term:
    """Осенний семестр 2026: 1 сентября — 27 декабря (17 недель), 4 ноября — праздник."""
    return Term("Осенний семестр 2026", date(2026, 9, 1), date(2026, 12, 27), (date(2026, 11, 4),))


def generate_problem() -> TimetablingProblem:
    """Учебный пример: два потока по три группы, 8 аудиторий, 8 преподавателей.

    Лекции читаются потоку целиком (≈80 человек) и помещаются только в
    большую лекционную аудиторию; семинары и лабораторные проводятся
    у каждой группы отдельно в аудиториях соответствующего типа.
    Объёмы — в академических часах за семестр.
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
            CourseClass("Матанализ", LECTURE, 0, stream, 64),
            CourseClass("Программирование", LECTURE, 1, stream, 32),
            CourseClass("Физика", LECTURE, 5, stream, 16),
            CourseClass("Дискр. матем.", LECTURE, 6, stream, 32),
        ]
        # Практические занятия каждой группе
        for group in stream:
            classes += [
                CourseClass("Матанализ", SEMINAR, 2, (group,), 32),
                CourseClass("Программирование", LAB, 3, (group,), 16),
                CourseClass("Англ. язык", SEMINAR, 4, (group,), 72),
                CourseClass("Физика", SEMINAR, 5, (group,), 16),
                CourseClass("Дискр. матем.", SEMINAR, 6, (group,), 16),
            ]

    # Факультатив для сводной группы из двух потоков (47 человек) — помещается в 102-ю
    classes.append(CourseClass("Маш. обучение", LECTURE, 7, (0, 3), 16))

    return TimetablingProblem(rooms, groups, teachers, classes, term=autumn_term_2026())


def _meeting_label(problem: TimetablingProblem, m_idx: int, rooms: np.ndarray) -> str:
    cls = problem.classes[problem.meetings[m_idx].class_idx]
    return f"{cls.subject} ({CLASS_TYPE_SHORT[cls.class_type]}) {problem.rooms[rooms[m_idx]].name}"


def format_group_timetables(problem: TimetablingProblem, chromosome: TChromosome) -> str:
    """Текстовое расписание каждой группы на цикл: строки — пары, столбцы — дни.

    При двухнедельном цикле для каждой группы выводятся две таблицы:
    числитель и знаменатель.
    """
    slots, rooms = problem.decode(chromosome)
    occ_meeting, occ_offset, occ_weekly = problem.occurrences()
    occ_slots = np.where(occ_weekly, slots[occ_meeting] % problem.slots_count + occ_offset,
                         slots[occ_meeting])
    width = 26
    lines: List[str] = []

    for g_idx, group in enumerate(problem.groups):
        lines.append(f"\nГруппа {group.name} ({group.size} чел.)")
        for week in range(problem.cycle_weeks):
            grid = [[[] for _ in range(problem.days_count)] for _ in range(problem.slots_per_day)]
            for o_idx, m_idx in enumerate(occ_meeting):
                if g_idx not in problem.classes[problem.meetings[m_idx].class_idx].groups:
                    continue
                o_week, rest = divmod(int(occ_slots[o_idx]), problem.slots_count)
                if o_week != week:
                    continue
                day, pair = divmod(rest, problem.slots_per_day)
                label = _meeting_label(problem, m_idx, rooms)
                grid[pair][day].append(label if occ_weekly[o_idx] else "*" + label)

            if problem.cycle_weeks > 1:
                lines.append(f"  {CYCLE_WEEK_NAMES[week]}")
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
    if problem.cycle_weeks > 1:
        lines.append("\n* — раз в две недели")

    return "\n".join(lines)


def format_class_list(problem: TimetablingProblem, chromosome: TChromosome) -> str:
    """Список занятий: объём, сколько пар поставлено, даты и встречи в сетке."""
    slots, rooms = problem.decode(chromosome)
    plan = problem.term_plan(chromosome)
    lines = [f"{'#':>3}  {'Занятие':<32} {'Группы':<24} {'Чел.':>4} {'Часов':>5} "
             f"{'Пар':>7}  {'Даты':<13} {'Преподаватель':<14} Встречи (время, неделя, аудитория)"]
    for c_idx, cls in enumerate(problem.classes):
        entry = plan[c_idx]
        groups = ", ".join(problem.groups[g].name for g in cls.groups)
        title = f"{cls.subject} ({CLASS_TYPE_NAMES[cls.class_type]})"
        dates = [d for d, _ in entry["sessions"]]
        held = f"{len(dates)}/{cls.pairs}" if problem.term else "-"
        span = f"{dates[0]:%d.%m}–{dates[-1]:%d.%m}" if dates else "-"
        meetings = "; ".join(
            f"{problem.slot_name(slots[m])}"
            f"{' ' + RECURRENCE_SHORT[problem.recurrence(m, int(slots[m]))] if problem.recurrence(m, int(slots[m])) != RECURRENCE_WEEKLY else ''}"
            f" {problem.rooms[rooms[m]].name}"
            for m in sorted(entry["meetings"], key=lambda m: int(slots[m]) % problem.slots_count))
        mark = " !!" if entry["shortfall"] else ""
        lines.append(
            f"{c_idx:>3}  {title:<32} {groups:<24} {problem.class_size(c_idx):>4} {cls.hours:>5} "
            f"{held:>7}  {span:<13} {problem.teachers[cls.teacher].name:<14} {meetings}{mark}")
    return "\n".join(lines)


def format_term_summary(problem: TimetablingProblem, chromosome: TChromosome) -> str:
    """Сводка по семестру: недели, праздники, сколько пар поставлено."""
    term = problem.term
    if term is None:
        return "Семестр не задан — расписание на одну типовую неделю."
    plan = problem.term_plan(chromosome)
    needed = int(problem.class_pairs().sum())
    held = sum(len(p["sessions"]) for p in plan)
    holidays = ", ".join(f"{d:%d.%m}" for d in term.holidays) or "нет"
    hours = sum(cls.hours for cls in problem.classes)
    lines = [
        f"{term.name}: {term.start:%d.%m.%Y} — {term.end:%d.%m.%Y}, недель: {term.weeks_count} "
        f"(1-я неделя — числитель), праздники: {holidays}",
        f"Встреча раз в две недели даёт {term.pairs_per_biweekly_meeting} пар, еженедельная — "
        f"{2 * term.pairs_per_biweekly_meeting}; всего встреч в сетке: {problem.meetings_count}",
        f"Пар за семестр: поставлено {held} из {needed} ({hours} ак. ч)",
    ]
    for c_idx, entry in enumerate(plan):
        if entry["shortfall"]:
            lines.append(f"  !! {problem.classes[c_idx].subject}: не хватает {entry['shortfall']} пар")
    return "\n".join(lines)
