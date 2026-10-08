import random

from core.interface import CrossoverStrategy


class SinglePointCrossover(CrossoverStrategy):
    def __init__(self, crossover_rate: float):
        self.crossover_rate = crossover_rate

    def clone(self):
        return SinglePointCrossover(self.crossover_rate)

    def crossover(self, chromosome1, chromosome2):
        if random.random() < self.crossover_rate:
            point = random.randint(1, len(chromosome1) - 1)
            child1 = chromosome1[:point] + chromosome2[point:]
            child2 = chromosome2[:point] + chromosome1[point:]
            return child1, child2

        return chromosome1, chromosome2
