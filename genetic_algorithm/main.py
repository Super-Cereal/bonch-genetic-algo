import random
import numpy as np

from core.genetic_algorithm import GeneticAlgorithm
from operators.selections.tournament_selection import TournamentSelection
from operators.crossovers.single_point_crossover import SinglePointCrossover
from operators.mutations.bit_flip_mutation import BitFlipMutation
from operators.elitism.top_n_elitism import TopNElitism
from operators.termination.stagnation_termination import StagnationTermination
from operators.termination.max_generations_termination import MaxGenerationsTermination
from resolvers.binary_decoders.binary_decoder import BinaryDecoder
from resolvers.binary_decoders.multi_variable_binary_decoder import MultiVariableBinaryDecoder
from visualization.plotter_2d import Plotter2d
from visualization.plotter_convergence import PlotterConvergence
from visualization.multi_variable_plotter_2d import MultiVariablePlotter2d


if __name__ == "__main__":
    random.seed(0)
    np.random.seed(0)

    def o1(x: float) -> float: return (1.85 - x) * np.cos(3.5 * x - 0.5)
    def o2(x: float) -> float: return x**2 * 5 * x + 3

    def t1(x) -> np.ndarray:
        x = np.asarray(x)
        return ((1 - x[..., 0])**2 + 100 * (x[..., 1] - x[..., 0]**2)**2)

    # 5
    def t2(x) -> np.ndarray:
        x = np.asarray(x)
        return -(x[..., 0] - 2)**2 - (x[..., 1] + 1)**2 + 5

    fitness = t2
    variables_count = 2
    plotter_variable_idx = 0

    chrom_len = 15
    pop_size = 40
    initial_population = np.random.randint(
        0, 2, size=(pop_size, chrom_len))

    borders = [(-10.0, 10.0), (-10.0, 10.0)]
    decoder = MultiVariableBinaryDecoder(
        borders,
        variables_count=variables_count
    )
    # decoder = BinaryDecoder(borders[0])

    ga = GeneticAlgorithm(
        fitness=lambda chromosomes: fitness(decoder.decode_many(chromosomes)),
        selection=TournamentSelection(2),
        crossover=SinglePointCrossover(0.8),
        mutation=BitFlipMutation(0.1),
        elitism=TopNElitism(0),
        termination_list=[
            StagnationTermination(30),
            MaxGenerationsTermination(1000)
        ],
        snapshot_interval=5,
    )

    best_individual, snapshots = ga.run(initial_population)

    best_x = decoder.decode(best_individual.chromosome)
    print(f"Лучшее решение: x = {best_x.tolist()}, f(x) = {best_individual.fitness}")

    # plotter = Plotter2d(o1, borders[0], decode=BinaryDecoder(chrom_len, borders[0]).decode)

    def scalar_fitness(values: list[float]) -> float:
        return float(fitness(np.asarray(values)))

    plotter = MultiVariablePlotter2d(
        scalar_fitness, decoder, borders,
        variable_idx=plotter_variable_idx,
        variables_fixed_values=[-1.0, -1.0])
    plotter.plot(snapshots)

    # plotter = PlotterConvergence()
    # plotter.plot(snapshots)
