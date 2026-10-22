import numpy as np

from core.interface import CrossoverStrategy


class SinglePointCrossover(CrossoverStrategy):
    def __init__(self, crossover_rate: float):
        self.crossover_rate = crossover_rate

    def clone(self):
        return SinglePointCrossover(self.crossover_rate)

    def crossover(self, chromosome1, chromosome2):
        child1, child2 = self.crossover_many(
            np.asarray([chromosome1]), np.asarray([chromosome2]))
        return child1[0], child2[0]

    def crossover_many(self, chromosomes1: np.ndarray, chromosomes2: np.ndarray):
        parents1 = np.asarray(chromosomes1)
        parents2 = np.asarray(chromosomes2)
        count, size = parents1.shape

        if size < 2:
            return parents1.copy(), parents2.copy()

        crossed = np.random.random(count) < self.crossover_rate
        points = np.random.randint(1, size, count)
        keep_first = np.arange(size)[None, :] < points[:, None]

        children1 = np.where(keep_first, parents1, parents2)
        children2 = np.where(keep_first, parents2, parents1)
        children1[~crossed] = parents1[~crossed]
        children2[~crossed] = parents2[~crossed]

        return children1, children2
