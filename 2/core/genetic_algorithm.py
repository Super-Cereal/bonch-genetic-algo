from typing import Callable, List


from core.interface import \
    GeneticAlgorithmStrategy, SelectionStrategy, \
    CrossoverStrategy, MutationStrategy, LocalSearchStrategy
from shared.dataclasses import Individual, Snapshot
from shared.types import TChromosome, TFitnessFnResult


class GeneticAlgorithm(GeneticAlgorithmStrategy):
    """Организует выполнение генетического алгоритма."""

    def __init__(self,
                 fitness: Callable[[TChromosome], TFitnessFnResult],
                 selection: SelectionStrategy,
                 crossover: CrossoverStrategy,
                 mutation: MutationStrategy,
                 elitism: int,
                 max_generations: int,
                 stagnation_limit: int,
                 snapshot_interval: int):
        self._fitness = fitness
        self._selection = selection
        self._crossover = crossover
        self._mutation = mutation
        self._elitism = elitism
        self._max_generations = max_generations
        self._stagnation_limit = stagnation_limit
        self._snapshot_interval = snapshot_interval

    def _form_population(self, chromosomes: List[TChromosome]):
        '''Формирование поколения – из хромосом делает обьекты с результатом функции'''
        return [Individual(c, self._fitness(c)) for c in chromosomes]

    def _form_next_population(self, population: List[Individual]):
        '''Формирование следующего поколения'''

        order = sorted(population, key=lambda idv: idv.fitness, reverse=True)
        next_chromosomes = [idv.chromosome for idv in order[:self._elitism]]

        while len(next_chromosomes) < len(population):
            parent1 = self._selection.select(population)
            parent2 = self._selection.select(population)

            child1, child2 = self._crossover.crossover(
                parent1.chromosome, parent2.chromosome)
            child1 = self._mutation.mutate(child1)
            child2 = self._mutation.mutate(child2)

            next_chromosomes.append(child1)
            if len(next_chromosomes) < len(population):
                next_chromosomes.append(child2)

        return self._form_population(next_chromosomes)

    def _get_best_individual(self, population: List[Individual]):
        '''Получить лучшего в поколении'''
        return max(population, key=lambda idv: idv.fitness)

    def run(self, initial_chromosomes):
        population = self._form_population(initial_chromosomes)
        best_individual = population[0]

        snapshots: List[Snapshot] = []
        stagnant_gens = 0

        for generation_idx in range(self._max_generations):
            current_best_individual = self._get_best_individual(population)

            # Обновление лучшего решения
            if current_best_individual.fitness > best_individual.fitness:
                best_individual = current_best_individual
                stagnant_gens = 0
            else:
                stagnant_gens += 1

            # Сохраняем снапшот, если время пришло
            if generation_idx % self._snapshot_interval == 0:
                snapshots.append(
                    Snapshot(generation_idx, best_individual, population))

            # Проверка стагнации
            if stagnant_gens >= self._stagnation_limit:
                if snapshots[-1].generation_idx != generation_idx:
                    snapshots.append(
                        Snapshot(generation_idx, best_individual, population))

                print(
                    f"Остановка: нет улучшения {self._stagnation_limit} поколений (поколение {generation_idx})")
                break

            population = self._form_next_population(population)

        else:
            if snapshots[-1].generation_idx != self._max_generations:
                snapshots.append(
                    Snapshot(self._max_generations, best_individual, population))
            print(
                f"Достигнуто максимальное число поколений ({self._max_generations})")

        return best_individual, snapshots
