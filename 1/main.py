import numpy as np

from decoders.binary_decoder import BinaryDecoder
from selections.tournament_selection import TournamentSelection
from crossovers.single_point_crossover import SinglePointCrossover
from mutations.bit_flip_mutation import BitFlipMutation
from genetic_algorithms.base_genetic_algorithm import BaseGeneticAlgorithm
from plotters.base_plotter import BasePlotter


if __name__ == "__main__":
    def fitness(x): return (1.85 - x) * np.cos(3.5 * x - 0.5)

    borders = (-20, 20)
    chrom_len = 8
    pop_size = 20
    selection_size = 3
    crossover_rate = 0.6
    mutation_rate = 0.08
    max_generations = 1000
    stagnation_limit = 30
    snapshot_interval = 10
    random_seed = 1

    decoder = BinaryDecoder(chrom_len, borders)
    selection = TournamentSelection(selection_size)
    crossover = SinglePointCrossover(crossover_rate)
    mutation = BitFlipMutation(mutation_rate)

    ga = BaseGeneticAlgorithm(
        fitness_func=fitness,
        decoder=decoder,
        selection=selection,
        crossover=crossover,
        mutation=mutation,
        pop_size=pop_size,
        max_generations=max_generations,
        stagnation_limit=stagnation_limit,
        snapshot_interval=snapshot_interval,
        random_seed=random_seed
    )

    best_individual, best_fitness, snapshots = ga.run()

    plotter = BasePlotter(fitness, borders)
    plotter.plot(snapshots)
