import numpy as np

from core.interface import MutationStrategy


class BitFlipMutation(MutationStrategy):
    def __init__(self, mutation_rate: float):
        self.mutation_rate = mutation_rate

    def clone(self):
        return BitFlipMutation(self.mutation_rate)

    def mutate(self, chromosome):
        return self.mutate_many(np.asarray([chromosome]))[0]

    def mutate_many(self, chromosomes: np.ndarray):
        bits = np.atleast_2d(np.asarray(chromosomes))
        flips = np.random.random(bits.shape) < self.mutation_rate
        return bits ^ flips.astype(bits.dtype)
