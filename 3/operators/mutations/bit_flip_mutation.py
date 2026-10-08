import random

from core.interface import MutationStrategy


class BitFlipMutation(MutationStrategy):
    def __init__(self, mutation_rate: float):
        self.mutation_rate = mutation_rate

    def clone(self):
        return BitFlipMutation(self.mutation_rate)

    def mutate(self, chromosome):
        return [1 - bit if random.random() < self.mutation_rate else bit for bit in chromosome]
