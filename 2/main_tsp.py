import random
import time

from core.genetic_algorithm import GeneticAlgorithm
from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.order_crossover import OrderCrossover
from operators.mutations.inversion_mutation import InversionMutation
from resolvers.tsp.tsp import generate_cities, generate_1line_cities, total_distance
from visualization.tsp_plotter import TspPlotter
from shared.types import TChromosome


if __name__ == "__main__":
    random.seed(0)

    # Задача комивояжера: минимизация длины замкнутого маршрута.
    cities_count = 500
    pop_size = 100
    selection_size = 2
    crossover_rate = 0.6
    mutation_rate = 0.1
    max_generations = 10000
    stagnation_limit = 50
    snapshot_interval = 30
    elitism = 5

    # cities = generate_cities(cities_count, 100)
    cities = generate_1line_cities(cities_count)

    # Ядро ГА максимизирует приспособленность,
    # поэтому длину маршрута умножаем на -1 (минимизация -> максимизация).
    def fitness(chromosome: TChromosome) -> float:
        return -total_distance(chromosome, cities)

    selection = TournamentSelection(selection_size)
    crossover = OrderCrossover(crossover_rate)
    mutation = InversionMutation(mutation_rate)

    initial_population = [random.sample(range(cities_count), cities_count)
                          for _ in range(pop_size)]

    ga = GeneticAlgorithm(
        fitness,
        selection,
        crossover,
        mutation,
        elitism=elitism,
        max_generations=max_generations,
        stagnation_limit=stagnation_limit,
        snapshot_interval=snapshot_interval,
    )

    start_time = time.perf_counter()
    best_individual, snapshots = ga.run(initial_population)
    work_time = time.perf_counter() - start_time

    best_route = best_individual.chromosome
    print(f"Время работы алгоритма: {work_time:.2f} с")
    print(f"Длина лучшего маршрута: {-best_individual.fitness:.2f}")
    print(f"Лучший маршрут: {best_route}")

    plotter = TspPlotter(cities)
    plotter.plot(snapshots)
