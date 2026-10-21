import random

from core.interface import CrossoverStrategy
from shared.types import TChromosome


class OrderCrossover(CrossoverStrategy):
    """Order crossover (OX1) для перестановок.

    Сечёт два разреза, копирует сегмент из первого родителя, а оставшиеся
    позиции заполняет городами второго родителя в порядке их следования
    (начиная после второго разреза, с обходом конца). Оба потомка —
    валидные перестановки.
    """

    def __init__(self, crossover_rate: float):
        self.crossover_rate = crossover_rate

    def clone(self):
        return OrderCrossover(self.crossover_rate)

    def crossover(self, chromosome1, chromosome2):
        if random.random() < self.crossover_rate:
            return self._cross(chromosome1, chromosome2), self._cross(chromosome2, chromosome1)
    
        return chromosome1, chromosome2

    def _cross(self, c1: TChromosome, c2: TChromosome) -> TChromosome:
        size = len(c1)
        i, j = sorted(random.sample(range(size), 2))

        child = [None] * size
        segment = c1[i:j]
        for k in range(i, j):
            child[k] = segment[k - i]  # type: ignore

        filled = set(segment)
        # порядок заполнения: c2, начиная после второго разреза, с обходом
        order = c2[j:] + c2[:j]
        fill = [city for city in order if city not in filled]

        f = 0
        pos = j
        while f < len(fill):
            if child[pos] is None:
                child[pos] = fill[f]  # type: ignore
                f += 1
            pos = (pos + 1) % size

        return child  # type: ignore
