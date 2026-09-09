import random

from selections.interface import SelectionStrategy


class TournamentSelection(SelectionStrategy):
    def __init__(self, tournament_size: int):
        self.tournament_size = tournament_size

    def select(self, population, fitnesses):
        participants_idx = random.sample(
            range(len(population)), self.tournament_size)

        best_idx = max(participants_idx, key=lambda i: fitnesses[i])

        return population[best_idx]
