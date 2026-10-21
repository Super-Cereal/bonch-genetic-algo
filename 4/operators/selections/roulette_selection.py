import numpy as np

from core.interface import SelectionStrategy
from shared.dataclasses import Population


class RouletteSelection(SelectionStrategy):
    def clone(self):
        return RouletteSelection()

    def select(self, population: Population) -> int:
        return int(self.select_many(population, 1)[0])

    def select_many(self, population: Population, count: int) -> np.ndarray:
        fitnesses = population.fitnesses
        weights = fitnesses - fitnesses.min() + 1.0
        return np.random.choice(len(population), size=count,
                                p=weights / weights.sum())
