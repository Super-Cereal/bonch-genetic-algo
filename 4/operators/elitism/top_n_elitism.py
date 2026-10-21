from typing import List

from core.interface import ElitismStrategy
from shared.dataclasses import Individual, Snapshot


class TopNElitism(ElitismStrategy):
    def __init__(self, elite_count: int):
        self.elite_count = elite_count

    def clone(self):
        return TopNElitism(self.elite_count)

    def select_elites(self, population_snapshot: Snapshot) -> List[Individual]:
        order = sorted(population_snapshot.population,
                       key=lambda idv: idv.fitness, reverse=True)
        return order[:self.elite_count]
