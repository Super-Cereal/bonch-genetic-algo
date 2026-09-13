import random
from typing import List
import numpy as np

from resolvers.binary_decoders.binary_decoder import BinaryDecoder
from resolvers.binary_decoders.multi_variable_binary_decoder import MultiVariableBinaryDecoder

from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.single_point_crossover import SinglePointCrossover
from operators.mutations.bit_flip_mutation import BitFlipMutation
from core.genetic_algorithm import GeneticAlgorithm

from visualization.plotter_2d import Plotter2d
from visualization.plotter_convergence import PlotterConvergence
from visualization.multi_variable_plotter_2d import MultiVariablePlotter2d


if __name__ == "__main__":
    random.seed(0)

    def o1(x: float) -> float: return (1.85 - x) * np.cos(3.5 * x - 0.5)
    def o2(x: float) -> float: return x**2 * 5 * x + 3

    def t1(x: List[float]) -> float:
        return ((1 - x[0])**2 + 100 * (x[1] - x[0]**2)**2)

    # 5
    def t2(x: List[float]) -> float:
        return -(x[0] - 2)**2 - (x[1] + 1)**2 + 5

    fitness = t2
    variables_count = 2
    plotter_variable_idx = 0

    borders = [(-10.0, 10.0), (-10.0, 10.0)]
    chrom_len = 15
    pop_size = 40
    selection_size = 2
    crossover_rate = 0.8
    mutation_rate = 0.1
    max_generations = 1000
    stagnation_limit = 3
    snapshot_interval = 5

    decoder = MultiVariableBinaryDecoder(
        borders, variables_count=variables_count)
    # decoder = BinaryDecoder(borders[0])
    selection = TournamentSelection(selection_size)
    crossover = SinglePointCrossover(crossover_rate)
    mutation = BitFlipMutation(mutation_rate)

    initial_population = [[random.randint(0, 1) for _ in range(chrom_len)]
                          for _ in range(pop_size)]

    # Фитнес-функция ГА принимает хромосому: декодируем и вычисляем функцию
    def ga_fitness(chromosome: List[int]) -> float:
        return fitness(decoder.decode(chromosome))

    ga = GeneticAlgorithm(
        ga_fitness,
        selection,
        crossover,
        mutation,
        elitism=0,
        max_generations=max_generations,
        stagnation_limit=stagnation_limit,
        snapshot_interval=snapshot_interval,
    )

    best_individual, snapshots = ga.run(initial_population)

    best_x = decoder.decode(best_individual.chromosome)
    print(f"Лучшее решение: x = {best_x}, f(x) = {best_individual.fitness}")

    # plotter = Plotter2d(o1, borders[0], decode=BinaryDecoder(chrom_len, borders[0]).decode)

    plotter = MultiVariablePlotter2d(
        fitness, decoder, borders,
        variable_idx=plotter_variable_idx,
        variables_fixed_values=[-1.0, -1.0])
    plotter.plot(snapshots)

    # plotter = PlotterConvergence()
    # plotter.plot(snapshots)
