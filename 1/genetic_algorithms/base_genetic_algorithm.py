import random

from typing import Callable, List, Tuple

from decoders.interface import DecoderStrategy
from selections.interface import SelectionStrategy
from crossovers.interface import CrossoverStrategy
from mutations.interface import MutationStrategy
from genetic_algorithms.interface import GeneticAlgorithm, Snapshot


class BaseGeneticAlgorithm(GeneticAlgorithm):
    """Организует выполнение генетического алгоритма."""

    def __init__(self,
                 fitness_func: Callable[[float], float],
                 decoder: DecoderStrategy,
                 selection: SelectionStrategy,
                 crossover: CrossoverStrategy,
                 mutation: MutationStrategy,
                 pop_size: int,
                 max_generations: int,
                 stagnation_limit: int,
                 snapshot_interval: int,
                 random_seed: int = 0):
        self._fitness_func = fitness_func
        self._decoder = decoder
        self._selection = selection
        self._crossover = crossover
        self._mutation = mutation
        self._pop_size = pop_size
        self._max_generations = max_generations
        self._stagnation_limit = stagnation_limit
        self._snapshot_interval = snapshot_interval

        random.seed(random_seed)

    def _generate_initial_population(self) -> List[List[int]]:
        chrom_len = self._decoder.chrom_len
        return [[random.randint(0, 1) for _ in range(chrom_len)] for _ in range(self._pop_size)]

    def _decode_population(self, population: List[List[int]]) -> List[float]:
        return [self._decoder.decode(individual) for individual in population]

    def _evaluate(self, x_values: List[float]) -> List[float]:
        return [self._fitness_func(x) for x in x_values]

    def _find_best(self, population: List[List[int]], fitnesses: List[float]):
        best_idx = max(range(len(fitnesses)), key=lambda i: fitnesses[i])
        return population[best_idx], fitnesses[best_idx]

    def run(self) -> Tuple[List[int], float, List[Snapshot]]:
        population = self._generate_initial_population()
        snapshots: List[Snapshot] = []

        stagnant_gens = 0
        best_individual = None
        best_fitness = -float('inf')

        # Переменные для хранения последних данных (на случай завершения без break)
        last_x_values = []
        last_fitnesses = []

        for gen in range(self._max_generations):
            x_values = self._decode_population(population)
            fitnesses = self._evaluate(x_values)

            last_x_values = x_values
            last_fitnesses = fitnesses

            current_best_individual, current_best_fitness = self._find_best(
                population, fitnesses)

            if gen % self._snapshot_interval == 0:
                snapshots.append(Snapshot(gen, x_values, fitnesses))

            # Обновление лучшего решения
            if current_best_fitness > best_fitness:
                best_fitness = current_best_fitness
                best_individual = current_best_individual[:]  # копия
                stagnant_gens = 0
            else:
                stagnant_gens += 1

            # Проверка стагнации
            if stagnant_gens >= self._stagnation_limit:
                if snapshots[-1].generation != gen:
                    snapshots.append(Snapshot(gen, x_values, fitnesses))
                print(
                    f"Остановка: нет улучшения {self._stagnation_limit} поколений (поколение {gen})")
                break

            # Формирование нового поколения
            new_population = []
            while len(new_population) < self._pop_size:
                parent1 = self._selection.select(population, fitnesses)
                parent2 = self._selection.select(population, fitnesses)

                child1, child2 = self._crossover.crossover(parent1, parent2)
                child1 = self._mutation.mutate(child1)
                child2 = self._mutation.mutate(child2)

                new_population.append(child1)
                if len(new_population) < self._pop_size:
                    new_population.append(child2)

            population = new_population

        else:
            if snapshots[-1].generation != self._max_generations:
                snapshots.append(Snapshot(self._max_generations,
                                 last_x_values, last_fitnesses))
            print(
                f"Достигнуто максимальное число поколений ({self._max_generations})")

        if not best_individual:
            raise UnboundLocalError(
                'Переменная best_individual не имеет значения')

        best_x = self._decoder.decode(best_individual)
        print(f"Лучшее решение: x = {best_x}, f(x) = {best_fitness}")

        return best_individual, best_fitness, snapshots
