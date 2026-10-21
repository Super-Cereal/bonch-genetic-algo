import random

from core.interface import SelectionStrategy


class RouletteSelection(SelectionStrategy):
    def clone(self):
        return RouletteSelection()

    def select(self, population):
        fitnesses = [idv.fitness for idv in population]
        min_fitness = min(fitnesses)
        weights = [f - min_fitness + 1 for f in fitnesses]

        return random.choices(population, weights, k=1)[0]
