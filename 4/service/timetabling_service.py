"""Сервис составления расписания.

Переводит JSON-представление задачи (DTO) в модель из
genetic_algorithm/resolvers/timetabling, запускает генетический алгоритм
и возвращает результат в виде, удобном для фронтенда.

Формат DTO задачи (ссылки между сущностями — индексы в массивах):
    {
      "days": ["Пн", ...], "slotTimes": ["08:30", ...],
      "term":     {"name": "Осенний семестр 2026", "startDate": "2026-09-01",
                   "endDate": "2026-12-27", "holidays": ["2026-11-04"]},
      "rooms":    [{"name": "101", "capacity": 120, "type": "lecture_hall"}],
      "groups":   [{"name": "ИВТ-21", "size": 25}],
      "teachers": [{"name": "Иванов И.И.", "unavailableDays": [0]}],
      "classes":  [{"subject": "Матанализ", "type": "lecture", "teacher": 0, "groups": [0, 1],
                    "hours": 32}]
    hours — академических часов за семестр (пара = 2 часа).
    }
"""
import random
import time
from datetime import date
from typing import Any, Dict, List

import numpy as np

from genetic_algorithm.core.genetic_algorithm import GeneticAlgorithm
from genetic_algorithm.operators.crossovers.uniform_crossover import UniformCrossover
from genetic_algorithm.operators.elitism.top_n_elitism import TopNElitism
from genetic_algorithm.operators.mutations.timetable_mutation import TimetableMutation
from genetic_algorithm.operators.selections.tournament_selection import TournamentSelection
from genetic_algorithm.operators.termination.max_generations_termination import MaxGenerationsTermination
from genetic_algorithm.operators.termination.stagnation_termination import StagnationTermination
from genetic_algorithm.resolvers.timetabling.timetabling import (
    ACADEMIC_HOURS_PER_PAIR, ROOM_TYPES_FOR_CLASS, CourseClass, Group, Room, Teacher, Term,
    TimetablingProblem, generate_problem)
from genetic_algorithm.resolvers.timetabling.timetabling_fitness import TimetablingFitness


ROOM_TYPES = {room_type for types in ROOM_TYPES_FOR_CLASS.values() for room_type in types}
CLASS_TYPES = set(ROOM_TYPES_FOR_CLASS)

MAX_CLASSES = 1000
MAX_TERM_WEEKS = 30
MAX_HOURS = 1000
MAX_MEETINGS = 2000

# Настройки алгоритма: значение по умолчанию и допустимый диапазон
SETTINGS_SPEC = {
    "populationSize":    (300, 10, 2000, int),
    "maxGenerations":    (5000, 1, 20000, int),
    "stagnationLimit":   (200, 1, 20000, int),
    "crossoverRate":     (0.9, 0.0, 1.0, float),
    "mutationsPerChild": (1.5, 0.0, 20.0, float),
    "tournamentSize":    (3, 1, 20, int),
    "eliteCount":        (5, 0, 200, int),
    "hardWeight":        (1000.0, 1.0, 1e6, float),
    "maxClassesPerDay":  (3, 1, 20, int),
    "minClassesPerDay":  (2, 1, 20, int),
    "seed":              (0, 0, 2**31 - 1, int),
}


class ValidationError(ValueError):
    """Некорректный запрос: сообщение возвращается клиенту как есть."""


def _require(condition: bool, message: str):
    if not condition:
        raise ValidationError(message)


def _list(dto: Dict[str, Any], key: str) -> List[Any]:
    value = dto.get(key)
    _require(isinstance(value, list), f"Поле «{key}» должно быть массивом")
    return value


def _str(item: Dict[str, Any], key: str, where: str) -> str:
    value = item.get(key)
    _require(isinstance(value, str) and value.strip() != "", f"{where}: поле «{key}» должно быть непустой строкой")
    return value.strip()


def _int(item: Dict[str, Any], key: str, where: str, low: int, high: int) -> int:
    value = item.get(key)
    _require(isinstance(value, int) and not isinstance(value, bool) and low <= value <= high,
             f"{where}: поле «{key}» должно быть целым числом от {low} до {high}")
    return value


def _date(value: Any, where: str) -> date:
    _require(isinstance(value, str), f"{where}: дата должна быть строкой ГГГГ-ММ-ДД")
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise ValidationError(f"{where}: некорректная дата «{value}»")


def term_from_dto(dto: Any) -> Term:
    _require(isinstance(dto, dict), "Семестр («term») должен быть объектом")
    name = _str(dto, "name", "Семестр")
    start = _date(dto.get("startDate"), "Начало семестра")
    end = _date(dto.get("endDate"), "Конец семестра")
    _require(start <= end, "Начало семестра должно быть не позже конца")
    holidays = dto.get("holidays", [])
    _require(isinstance(holidays, list), "Праздники должны быть массивом дат")
    term = Term(name, start, end, tuple(sorted({_date(h, "Праздник") for h in holidays})))
    _require(term.weeks_count <= MAX_TERM_WEEKS, f"Семестр длиннее {MAX_TERM_WEEKS} недель")
    return term


def get_sample_problem() -> Dict[str, Any]:
    return problem_to_dto(generate_problem())


def problem_to_dto(problem: TimetablingProblem) -> Dict[str, Any]:
    return {
        "days": list(problem.days),
        "slotTimes": list(problem.slot_times),
        "term": None if problem.term is None else {
            "name": problem.term.name,
            "startDate": problem.term.start.isoformat(),
            "endDate": problem.term.end.isoformat(),
            "holidays": [h.isoformat() for h in problem.term.holidays],
        },
        "rooms": [{"name": r.name, "capacity": r.capacity, "type": r.room_type} for r in problem.rooms],
        "groups": [{"name": g.name, "size": g.size} for g in problem.groups],
        "teachers": [{"name": t.name, "unavailableDays": list(t.unavailable_days)} for t in problem.teachers],
        "classes": [{"subject": c.subject, "type": c.class_type, "teacher": c.teacher,
                     "groups": list(c.groups), "hours": c.hours} for c in problem.classes],
    }


def problem_from_dto(dto: Any) -> TimetablingProblem:
    _require(isinstance(dto, dict), "Задача должна быть объектом")

    days = _list(dto, "days")
    slot_times = _list(dto, "slotTimes")
    _require(0 < len(days) <= 7 and all(isinstance(d, str) for d in days), "Нужно от 1 до 7 учебных дней")
    _require(0 < len(slot_times) <= 12 and all(isinstance(s, str) for s in slot_times), "Нужно от 1 до 12 пар в день")

    term = term_from_dto(dto.get("term"))
    _require(len(days) <= 7, "Учебных дней в неделе не больше 7")

    rooms = []
    for i, item in enumerate(_list(dto, "rooms")):
        where = f"Аудитория #{i + 1}"
        _require(isinstance(item, dict), f"{where}: ожидался объект")
        room_type = item.get("type")
        _require(room_type in ROOM_TYPES, f"{where}: неизвестный тип «{room_type}»")
        rooms.append(Room(_str(item, "name", where), _int(item, "capacity", where, 1, 100000), room_type))
    _require(len(rooms) > 0, "Нужна хотя бы одна аудитория")

    groups = []
    for i, item in enumerate(_list(dto, "groups")):
        where = f"Группа #{i + 1}"
        _require(isinstance(item, dict), f"{where}: ожидался объект")
        groups.append(Group(_str(item, "name", where), _int(item, "size", where, 1, 100000)))

    teachers = []
    for i, item in enumerate(_list(dto, "teachers")):
        where = f"Преподаватель #{i + 1}"
        _require(isinstance(item, dict), f"{where}: ожидался объект")
        unavailable = item.get("unavailableDays", [])
        _require(isinstance(unavailable, list) and all(
            isinstance(d, int) and 0 <= d < len(days) for d in unavailable),
            f"{where}: недоступные дни должны быть индексами дней недели")
        teachers.append(Teacher(_str(item, "name", where), tuple(sorted(set(unavailable)))))

    classes = []
    for i, item in enumerate(_list(dto, "classes")):
        where = f"Занятие #{i + 1}"
        _require(isinstance(item, dict), f"{where}: ожидался объект")
        class_type = item.get("type")
        _require(class_type in CLASS_TYPES, f"{where}: неизвестный тип «{class_type}»")
        teacher = _int(item, "teacher", where, 0, max(len(teachers) - 1, 0))
        _require(len(teachers) > 0, f"{where}: нет ни одного преподавателя")
        class_groups = item.get("groups")
        _require(isinstance(class_groups, list) and len(class_groups) > 0 and all(
            isinstance(g, int) and 0 <= g < len(groups) for g in class_groups),
            f"{where}: список групп должен содержать индексы существующих групп")
        hours = _int(item, "hours", where, 2, MAX_HOURS)
        _require(hours % ACADEMIC_HOURS_PER_PAIR == 0,
                 f"{where}: часов должно быть чётное число (пара — {ACADEMIC_HOURS_PER_PAIR} ак. часа)")
        classes.append(CourseClass(_str(item, "subject", where), class_type, teacher,
                                   tuple(sorted(set(class_groups))), hours))
    _require(0 < len(classes) <= MAX_CLASSES, f"Нужно от 1 до {MAX_CLASSES} занятий")

    problem = TimetablingProblem(rooms, groups, teachers, classes, list(days), list(slot_times), term)
    _require(problem.meetings_count <= MAX_MEETINGS,
             f"Слишком большой объём: {problem.meetings_count} встреч в сетке (не больше {MAX_MEETINGS})")
    return problem


def settings_from_dto(dto: Any) -> Dict[str, Any]:
    dto = dto or {}
    _require(isinstance(dto, dict), "Настройки должны быть объектом")
    settings = {}
    for key, (default, low, high, kind) in SETTINGS_SPEC.items():
        value = dto.get(key, default)
        _require(isinstance(value, (int, float)) and not isinstance(value, bool),
                 f"Настройка «{key}» должна быть числом")
        _require(kind is float or float(value).is_integer(), f"Настройка «{key}» должна быть целым числом")
        _require(low <= value <= high, f"Настройка «{key}» должна быть в диапазоне [{low}, {high}]")
        settings[key] = kind(value)
    _require(settings["eliteCount"] < settings["populationSize"],
             "Число элитных особей должно быть меньше размера популяции")
    return settings


def solve(request: Any) -> Dict[str, Any]:
    """Составляет расписание генетическим алгоритмом."""
    _require(isinstance(request, dict), "Тело запроса должно быть объектом")
    problem = problem_from_dto(request.get("problem"))
    settings = settings_from_dto(request.get("settings"))

    seed = settings["seed"]
    random.seed(seed)
    np.random.seed(seed)

    fitness = TimetablingFitness(problem, hard_weight=settings["hardWeight"],
                                 max_classes_per_day=settings["maxClassesPerDay"],
                                 min_classes_per_day=settings["minClassesPerDay"])
    ga = GeneticAlgorithm(
        fitness=fitness,
        selection=TournamentSelection(settings["tournamentSize"]),
        crossover=UniformCrossover(settings["crossoverRate"]),
        mutation=TimetableMutation(
            mutation_rate=min(1.0, settings["mutationsPerChild"] / problem.meetings_count),
            slots_count=problem.cycle_slots_count,
            rooms_count=problem.rooms_count,
            allowed_rooms=problem.meeting_suitable_rooms()),
        elitism=TopNElitism(settings["eliteCount"]),
        termination_list=[
            StagnationTermination(settings["stagnationLimit"], None),
            MaxGenerationsTermination(settings["maxGenerations"]),
        ],
        # Снапшот хранит всю популяцию, поэтому шаг подбирается так, чтобы
        # график сходимости был подробным, но память не росла без меры
        snapshot_interval=max(1, min(settings["maxGenerations"], settings["stagnationLimit"]) // 50),
    )

    start = time.perf_counter()
    best, snapshots = ga.run(problem.random_chromosomes(settings["populationSize"]), seed=seed)
    elapsed = time.perf_counter() - start

    violations = {name: int(value[0]) for name, value in fitness.violations(best.chromosome).items()}
    slots, rooms = problem.decode(best.chromosome)
    plan = problem.term_plan(best.chromosome)

    convergence: Dict[int, float] = {}
    for snapshot in snapshots:
        convergence[snapshot.generation_idx] = -float(snapshot.best_individual.fitness) + 0.0

    return {
        # Встречи — места занятий в сетке. slot — слот недели (день * пар_в_дне + пара),
        # recurrence — weekly/odd/even
        "meetings": [{
            "class": meeting.class_idx,
            "slot": int(s) % problem.slots_count,
            "room": int(r),
            "recurrence": problem.recurrence(m_idx, int(s)),
        } for m_idx, (meeting, s, r) in enumerate(zip(problem.meetings, slots, rooms))],
        # Для каждого занятия — пары в календаре (дата и встреча) и нехватка
        "classes": [{
            "sessions": [{"date": d.isoformat(), "meeting": m} for d, m in entry["sessions"]],
            "shortfall": entry["shortfall"],
        } for entry in plan],
        "cycleWeeks": problem.cycle_weeks,
        "violations": violations,
        "hardViolations": sum(violations[name] for name in fitness.HARD),
        "softPenalty": sum(violations[name] for name in fitness.SOFT),
        "penalty": -float(best.fitness) + 0.0,
        "generations": int(snapshots[-1].generation_idx),
        "elapsedSeconds": elapsed,
        "convergence": [{"generation": g, "penalty": p} for g, p in sorted(convergence.items())],
        "settings": settings,
    }
