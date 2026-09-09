from shared.fitness_fn_args import FitnessFnArgs
from shared.snapshot import Snapshot
import random

from typing import Callable, List, Tuple

from core.interface import BinaryGeneticAlgorithmStrategy, BinaryDecoderStrategy, SelectionStrategy, CrossoverStrategy, MutationStrategy


class BinaryGeneticAlgorithm(BinaryGeneticAlgorithmStrategy[FitnessFnArgs]):
    """Организует выполнение генетического алгоритма."""

    def __init__(self,
                 fitness: Callable[[FitnessFnArgs], float],
                 decoder: BinaryDecoderStrategy[FitnessFnArgs],
                 selection: SelectionStrategy,
                 crossover: CrossoverStrategy,
                 mutation: MutationStrategy,
                 pop_size: int,
                 max_generations: int,
                 stagnation_limit: int,
                 snapshot_interval: int,
                 random_seed: int = 0):
        self._fitness = fitness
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

    def _decode_population(self, population: List[List[int]]) -> List[FitnessFnArgs]:
        return [self._decoder.decode(individual) for individual in population]

    def _evaluate(self, variables: List[FitnessFnArgs]) -> List[float]:
        return [self._fitness(x) for x in variables]

    def _find_best_idx(self, population: List[List[int]], results: List[float]):
        best_idx = max(range(len(results)), key=lambda i: results[i])
        return best_idx

    def run(self) -> Tuple[List[int], float, List[Snapshot[FitnessFnArgs]]]:
        population = self._generate_initial_population()
        snapshots: List[Snapshot[FitnessFnArgs]] = []

        stagnant_gens = 0
        best_idx = 0
        best_individual = population[best_idx]
        best_result = -float('inf')

        # Переменные для хранения последних данных (на случай завершения без break)
        last_variables = []
        last_results = []

        for generation_idx in range(self._max_generations):
            variables = self._decode_population(population)
            results = self._evaluate(variables)

            last_variables = variables
            last_results = results

            best_idx = self._find_best_idx(population, results)
            current_best_individual, current_best_result = population[best_idx], results[best_idx]

            # Обновление лучшего решения
            if current_best_result > best_result:
                best_result = current_best_result
                best_individual = current_best_individual
                stagnant_gens = 0
            else:
                stagnant_gens += 1

            # Сохраняем снапшот, если время пришло
            if generation_idx % self._snapshot_interval == 0:
                snapshots.append(
                    Snapshot(generation_idx, (variables[best_idx], best_result), variables, results))

            # Проверка стагнации
            if stagnant_gens >= self._stagnation_limit:
                if snapshots[-1].generation_idx != generation_idx:
                    snapshots.append(
                        Snapshot(generation_idx, (variables[best_idx], best_result), variables, results))
                print(
                    f"Остановка: нет улучшения {self._stagnation_limit} поколений (поколение {generation_idx})")
                break

            # Формирование нового поколения
            new_population = []
            while len(new_population) < self._pop_size:
                parent1 = self._selection.select(population, results)
                parent2 = self._selection.select(population, results)

                child1, child2 = self._crossover.crossover(parent1, parent2)
                child1 = self._mutation.mutate(child1)
                child2 = self._mutation.mutate(child2)

                new_population.append(child1)
                if len(new_population) < self._pop_size:
                    new_population.append(child2)

            population = new_population

        else:
            if snapshots[-1].generation_idx != self._max_generations:
                snapshots.append(
                    Snapshot(self._max_generations, (last_variables[best_idx], best_result), last_variables, last_results))
            print(
                f"Достигнуто максимальное число поколений ({self._max_generations})")

        if not best_individual:
            raise UnboundLocalError(
                'Переменная best_individual не имеет значения')

        best_x = self._decoder.decode(best_individual)
        print(f"Лучшее решение: x = {best_x}, f(x) = {best_result}")

        return best_individual, best_result, snapshots
