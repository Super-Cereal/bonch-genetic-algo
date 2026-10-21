import random

from core.interface import SelectionStrategy


class TournamentSelection(SelectionStrategy):
    def __init__(self, tournament_size: int = 2):
        self.tournament_size = tournament_size

    def clone(self):
        return TournamentSelection(self.tournament_size)

    def select(self, population):
        participants = random.sample(population, self.tournament_size)

        return max(participants, key=lambda idv: idv.fitness)
