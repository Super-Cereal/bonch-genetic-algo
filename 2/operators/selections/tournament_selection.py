import random

from typing import List

from core.interface import SelectionStrategy
from shared.dataclasses import Individual


class TournamentSelection(SelectionStrategy):
    def __init__(self, tournament_size: int):
        self.tournament_size = tournament_size

    def select(self, population: List[Individual]) -> Individual:
        participants = random.sample(population, self.tournament_size)
        return max(participants, key=lambda idv: idv.fitness)
