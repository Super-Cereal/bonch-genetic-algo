import random
import time

import numpy as np

from core.genetic_algorithm import GeneticAlgorithm
from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.order_crossover import OrderCrossover
from operators.mutations.inversion_mutation import InversionMutation
from operators.migrations.ring_migration import RingMigration
from operators.elitism.top_n_elitism import TopNElitism
from operators.termination.stagnation_termination import StagnationTermination
from operators.termination.max_generations_termination import MaxGenerationsTermination
from operators.termination.island_terminations.max_island_generations import MaxIslandGenerationsTermination
from operators.termination.island_terminations.island_stagnation_termination import IslandStagnationTermination
from resolvers.tsp.tsp import generate_cities, generate_1line_cities
from resolvers.tsp.tsp_fitness import TspFitness
from visualization.tsp_plotter import TspPlotter


if __name__ == "__main__":
    seed = 0
    random.seed(seed)
    np.random.seed(seed)

    cities_count = 500
    pop_size = 400

    # cities = generate_cities(cities_count, border=100)
    cities = generate_1line_cities(cities_count)
    initial_population = [
        np.stack([np.random.permutation(cities_count) for _ in range(pop_size)])
        for _ in range(10)
    ]

    ga = GeneticAlgorithm(
        fitness=TspFitness(cities),
        selection=TournamentSelection(),
        crossover=OrderCrossover(0.7),
        mutation=InversionMutation(0.1),
        elitism=TopNElitism(10),
        termination_list=[StagnationTermination(50, None)],
        snapshot_interval=100,
    )

    start_time = time.perf_counter()
    best_island, islands = ga.run_islands(initial_population, migration=RingMigration(0.3), migration_interval=200,
                                          island_terminations=[IslandStagnationTermination(2),
                                                               MaxIslandGenerationsTermination(10000)], seed=seed)
    work_time = time.perf_counter() - start_time

    best_individual, snapshots = best_island
    print(f"Время работы алгоритма: {work_time:.2f} с")
    print(f"Длина лучшего маршрута: {-best_individual.fitness:.2f}")
    print(f"Лучший маршрут: {best_individual.chromosome.tolist()}")

    plotter = TspPlotter(cities)
    plotter.plot(snapshots)

    # for best_individual, snapshots in islands:
    #     print(f"Время работы алгоритма: {work_time:.2f} с")
    #     print(f"Длина лучшего маршрута: {-best_individual.fitness:.2f}")
    #     print(f"Лучший маршрут: {best_individual.chromosome}")

    #     plotter = TspPlotter(cities)
    #     plotter.plot(snapshots)
