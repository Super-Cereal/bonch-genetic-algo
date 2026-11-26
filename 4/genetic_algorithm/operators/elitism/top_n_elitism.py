import numpy as np

from core.interface import ElitismStrategy
from shared.dataclasses import Population


class TopNElitism(ElitismStrategy):
    def __init__(self, elite_count: int):
        self.elite_count = elite_count

    def clone(self):
        return TopNElitism(self.elite_count)

    def select_elites(self, population: Population) -> np.ndarray:
        order = np.argsort(-population.fitnesses, kind='stable')[:self.elite_count]
        return order
