from typing import List
import numpy as np  # type: ignore

from resolvers.binary_decoders.binary_decoder import BinaryDecoder
from resolvers.binary_decoders.multi_variable_binary_decoder import MultiVariableBinaryDecoder

from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.single_point_crossover import SinglePointCrossover
from operators.mutations.bit_flip_mutation import BitFlipMutation
from core.binary_genetic_algorithm import BinaryGeneticAlgorithm

from visualization.plotter_2d import Plotter2d
from visualization.plotter_convergence import PlotterConvergence
from visualization.multi_variable_plotter_2d import MultiVariablePlotter2d


if __name__ == "__main__":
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
    random_seed = 0

    decoder = MultiVariableBinaryDecoder(
        chrom_len, borders, variables_count=variables_count)
    # decoder = BinaryDecoder(chrom_len, borders[0])
    selection = TournamentSelection(selection_size)
    crossover = SinglePointCrossover(crossover_rate)
    mutation = BitFlipMutation(mutation_rate)

    ga = BinaryGeneticAlgorithm(
        fitness,
        decoder,
        selection,
        crossover,
        mutation,
        pop_size=pop_size,
        max_generations=max_generations,
        stagnation_limit=stagnation_limit,
        snapshot_interval=snapshot_interval,
        random_seed=random_seed
    )

    best_individual, best_fitness, snapshots = ga.run()

    # plotter = Plotter2d(fitness, borders[0])

    plotter = MultiVariablePlotter2d(
        fitness, borders, variables_count=variables_count,
        variable_idx=plotter_variable_idx,
        variables_fixed_values=[-1.0, -1.0])
    plotter.plot(snapshots)

    # plotter = PlotterConvergence()

    plotter.plot(snapshots)
