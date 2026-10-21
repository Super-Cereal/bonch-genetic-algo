import numpy as np

from core.interface import SelectionStrategy
from shared.dataclasses import Population


class TournamentSelection(SelectionStrategy):
    def __init__(self, tournament_size: int = 2):
        self.tournament_size = tournament_size

    def clone(self):
        return TournamentSelection(self.tournament_size)

    def select(self, population: Population) -> int:
        return int(self.select_many(population, 1)[0])

    def select_many(self, population: Population, count: int) -> np.ndarray:
        fitnesses = population.fitnesses
        participants = np.random.randint(0, len(population),
                                         size=(count, self.tournament_size))
        winners = participants[np.arange(count),
                               fitnesses[participants].argmax(axis=1)]

        return winners
