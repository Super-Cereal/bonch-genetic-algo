import random
import time

from core.genetic_algorithm import GeneticAlgorithm
from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.order_crossover import OrderCrossover
from operators.mutations.inversion_mutation import InversionMutation
from operators.migrations.ring_migration import RingMigration
from operators.elitism.top_n_elitism import TopNElitism
from operators.termination.stagnation_termination import StagnationTermination
from operators.termination.max_generations_termination import MaxGenerationsTermination
from resolvers.tsp.tsp import generate_cities, generate_1line_cities, total_distance
from visualization.tsp_plotter import TspPlotter


class TspFitness:
    def __init__(self, cities):
        self.cities = cities

    def __call__(self, chromosome):
        return -total_distance(chromosome, self.cities)


if __name__ == "__main__":
    seed = 0
    random.seed(seed)

    cities_count = 100
    pop_size = 400

    cities = generate_cities(cities_count, border=100)
    # cities = generate_1line_cities(cities_count)
    initial_population = [
        [random.sample(range(cities_count), cities_count) for _ in range(pop_size)],
        [random.sample(range(cities_count), cities_count) for _ in range(pop_size)],
        [random.sample(range(cities_count), cities_count) for _ in range(pop_size)],
    ]

    ga = GeneticAlgorithm(
        fitness=TspFitness(cities),
        selection=TournamentSelection(),
        crossover=OrderCrossover(0.7),
        mutation=InversionMutation(0.1),
        elitism=TopNElitism(3),
        termination_list=[],
        snapshot_interval=100,
    )

    start_time = time.perf_counter()
    results = ga.run_islands(initial_population, migration=RingMigration(0.1), migration_interval=200, migration_count=15, seed=seed)

    for best_individual, snapshots in results:
        work_time = time.perf_counter() - start_time

        print(f"Время работы алгоритма: {work_time:.2f} с")
        print(f"Длина лучшего маршрута: {-best_individual.fitness:.2f}")
        print(f"Лучший маршрут: {best_individual.chromosome}")

        plotter = TspPlotter(cities)
        plotter.plot(snapshots)
