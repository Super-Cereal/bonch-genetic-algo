import random
from typing import List

from resolvers.tsp.tsp import generate_cities, total_distance

from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.order_crossover import OrderCrossover
from operators.mutations.inversion_mutation import InversionMutation
from core.genetic_algorithm import GeneticAlgorithm

from visualization.tsp_plotter import TspPlotter


if __name__ == "__main__":
    random.seed(0)

    # Задача комивояжера: минимизация длины замкнутого маршрута.
    cities_count = 12
    pop_size = 40
    selection_size = 2
    crossover_rate = 0.8
    mutation_rate = 0.01
    max_generations = 1000
    stagnation_limit = 50
    snapshot_interval = 20

    cities = generate_cities(cities_count)

    # Ядро ГА максимизирует приспособленность,
    # поэтому длину маршрута умножаем на -1 (минимизация -> максимизация).
    def fitness(route: List[int]) -> float:
        return -total_distance(route, cities)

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
        max_generations=max_generations,
        stagnation_limit=stagnation_limit,
        snapshot_interval=snapshot_interval,
    )

    best_individual, snapshots = ga.run(initial_population)

    best_route = best_individual.chromosome
    print(f"Города: {cities}")
    print(f"Лучший маршрут: {best_route}")
    print(f"Длина лучшего маршрута: {total_distance(best_route, cities):.2f}")

    plotter = TspPlotter(cities)
    plotter.plot(snapshots)
