import random
import time

import numpy as np

from core.genetic_algorithm import GeneticAlgorithm
from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.uniform_crossover import UniformCrossover
from operators.mutations.timetable_mutation import TimetableMutation
from operators.elitism.top_n_elitism import TopNElitism
from operators.termination.stagnation_termination import StagnationTermination
from operators.termination.max_generations_termination import MaxGenerationsTermination
from resolvers.timetabling.timetabling import (
    generate_problem, format_group_timetables, format_class_list, format_term_summary)
from resolvers.timetabling.timetabling_fitness import TimetablingFitness
from visualization.timetable_plotter import TimetablePlotter


VIOLATION_NAMES = {
    "room_clashes": "Две пары в одной аудитории одновременно",
    "teacher_clashes": "Преподаватель на двух парах одновременно",
    "group_clashes": "У группы две пары одновременно",
    "room_capacity": "Аудитория меньше численности потока/группы",
    "room_type": "Неподходящий тип аудитории",
    "teacher_unavailable": "Пара в нерабочий день преподавателя",
    "term_shortfall": "Не хватает учебных дат в семестре (пар)",
    "group_gaps": "«Окна» у групп",
    "group_overload": "Пары сверх лимита в день",
    "group_underload": "Кол-во пар меньше минимального порога",
    "late_classes": "Пары на последнем слоте дня",
}


if __name__ == "__main__":
    seed = 0
    random.seed(seed)
    np.random.seed(seed)

    problem = generate_problem()
    fitness = TimetablingFitness(problem, hard_weight=1000, max_classes_per_day=3)

    pop_size = 300
    initial_population = problem.random_chromosomes(pop_size)

    ga = GeneticAlgorithm(
        fitness=fitness,
        selection=TournamentSelection(3),
        crossover=UniformCrossover(0.9),
        mutation=TimetableMutation(
            mutation_rate=1.5 / problem.meetings_count,  # ≈1.5 перенесённых встречи на потомка
            slots_count=problem.cycle_slots_count,
            rooms_count=problem.rooms_count,
            allowed_rooms=problem.meeting_suitable_rooms()),
        elitism=TopNElitism(5),
        termination_list=[
            StagnationTermination(200, ""),
            MaxGenerationsTermination(5000),
        ],
        snapshot_interval=50,
    )

    print(f"Занятий: {problem.classes_count} (встреч в сетке: {problem.meetings_count}), групп: {len(problem.groups)}, "
          f"аудиторий: {problem.rooms_count}, слотов: {problem.slots_count} "
          f"({problem.days_count} дн. × {problem.slots_per_day} пар), "
          f"цикл: {problem.cycle_weeks} нед.")

    start_time = time.perf_counter()
    best_individual, snapshots = ga.run(initial_population, seed=seed)
    work_time = time.perf_counter() - start_time

    best = best_individual.chromosome
    violations = {name: int(value[0]) for name, value in fitness.violations(best).items()}
    hard = sum(violations[name] for name in fitness.HARD)
    soft = sum(violations[name] for name in fitness.SOFT)

    print(f"Время работы алгоритма: {work_time:.2f} с, поколений: {snapshots[-1].generation_idx}")
    print(f"Фитнес лучшего расписания: {best_individual.fitness + 0.0:.0f} "
          f"(жёстких нарушений: {hard}, мягкий штраф: {soft})")
    print("Расписание " + ("ДОПУСТИМО" if hard == 0 else "НЕДОПУСТИМО"))

    print("\nЖёсткие ограничения:")
    for name in fitness.HARD:
        print(f"  {VIOLATION_NAMES[name]:<45} {violations[name]}")
    print("Мягкие ограничения:")
    for name in fitness.SOFT:
        print(f"  {VIOLATION_NAMES[name]:<45} {violations[name]}")

    print("\n" + format_term_summary(problem, best))
    print("\n" + format_class_list(problem, best))
    print(format_group_timetables(problem, best))

    plotter = TimetablePlotter(problem)
    plotter.plot(snapshots)
