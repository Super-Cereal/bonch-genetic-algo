import random
from typing import Callable, List
from concurrent.futures import ProcessPoolExecutor

from core.interface import \
    SelectionStrategy, CrossoverStrategy, \
    MutationStrategy, ElitismStrategy, \
    TerminationStrategy, MigrationStrategy
from operators.termination.generations_count_termination import GenerationsCountTermination
from shared.dataclasses import Individual, Snapshot
from shared.types import TChromosome, TFitnessFnResult


class GeneticAlgorithm:
    def __init__(self,
                 fitness: Callable[[TChromosome], TFitnessFnResult],
                 selection: SelectionStrategy,
                 crossover: CrossoverStrategy,
                 mutation: MutationStrategy,
                 elitism: ElitismStrategy,
                 termination_list: List[TerminationStrategy],
                 snapshot_interval: int = 25):
        self._fitness = fitness
        self._selection = selection
        self._crossover = crossover
        self._mutation = mutation
        self._elitism = elitism
        self._termination_list = termination_list
        self._snapshot_interval = snapshot_interval

    def _form_population(self, chromosomes: List[TChromosome]):
        '''Формирование поколения – из хромосом делает обьекты с результатом функции'''
        return [Individual(c, self._fitness(c)) for c in chromosomes]

    def _form_next_population(self, population_snapshot: Snapshot):
        '''Формирование следующего поколения'''

        population = population_snapshot.population
        elites = self._elitism.select_elites(population_snapshot)
        next_chromosomes = [idv.chromosome for idv in elites]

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

    def _get_population_best_individual(self, population: List[Individual]):
        '''Получить лучшего в поколении'''
        return max(population, key=lambda idv: idv.fitness)

    def _get_population_avg_fitness(self, population: List[Individual]):
        '''Среднее значение фитнеса в поколении'''
        return sum(idv.fitness for idv in population) / len(population)

    def run_islands(self,
                    initial_chromosomes: List[List[TChromosome]],
                    migration: MigrationStrategy,
                    migration_interval: int,
                    migration_count: int,
                    seed: int):
        assert len(initial_chromosomes) <= 3
        assert migration_interval >= 1

        random.seed(seed)

        islands_count = len(initial_chromosomes)
        GAs = [
            GeneticAlgorithm(self._fitness,
                             self._selection,
                             self._crossover,
                             self._mutation,
                             self._elitism,
                             self._termination_list,
                             snapshot_interval=9999)
            for _ in range(0, islands_count)
        ]

        results = [
            GA.run(chromosomes, [GenerationsCountTermination(1)])
            for GA, chromosomes in zip(GAs, initial_chromosomes)
        ]
        snapshots = [result[1][-1] for result in results]

        with ProcessPoolExecutor(max_workers=islands_count) as ex:
            for step in range(migration_count):
                seeds = [random.randint(0, 2**31 - 1) for _ in range(islands_count)]
                futures = [
                    ex.submit(GAs[i].run, snapshots[i], [GenerationsCountTermination(
                        migration_interval, snapshots[i].generation_idx)], seeds[i])
                    for i in range(islands_count)
                ]
                results = [f.result() for f in futures]
                snapshots = [result[1][-1] for result in results]

                if step % 5 == 0:
                    global_best_fit = max(result[0].fitness for result in results)
                    per_island = ", ".join(f"{result[0].fitness:.3f}" for result in results)
                    print(f"[step {step:3d}] global={global_best_fit:.4f}  islands=[{per_island}]")

                snapshots = migration.migration(snapshots)

        return results

    def run(self, initial_data: List[TChromosome] | Snapshot, extra_terminations: List[TerminationStrategy] | None = None, seed: int = 0):
        random.seed(seed)

        if type(initial_data) == list:
            generation_idx = 0
            stagnant_gens = 0
            population = self._form_population(initial_data)
            best_individual = self._get_population_best_individual(population)

            population_snapshot = Snapshot(
                generation_idx=generation_idx,
                stagnant_gens=stagnant_gens,
                population=population,
                best_individual=best_individual,
                avg_fitness=self._get_population_avg_fitness(population)
            )
        elif type(initial_data) == Snapshot:
            generation_idx = initial_data.generation_idx
            stagnant_gens = initial_data.stagnant_gens
            population = initial_data.population
            best_individual = initial_data.best_individual

            population_snapshot = initial_data
        else:
            raise ValueError(initial_data)

        snapshots: List[Snapshot] = [population_snapshot]
        termination_list = self._termination_list if extra_terminations is None else \
            self._termination_list + extra_terminations

        while True:
            # Проверка условия остановки:
            for termination in termination_list:
                if termination.should_terminate(population_snapshot):
                    snapshots.append(population_snapshot)
                    text = termination.get_termination_text(population_snapshot)
                    if text: print(text)
                    return best_individual, snapshots

            generation_idx += 1
            population = self._form_next_population(population_snapshot)
            population_best_individual = self._get_population_best_individual(
                population)

            # Обновление лучшего решения
            if population_best_individual.fitness > best_individual.fitness:
                best_individual = population_best_individual
                stagnant_gens = 0
            else:
                stagnant_gens += 1

            # Сохраняем снапшот, если время пришло
            if generation_idx % self._snapshot_interval == 0:
                snapshots.append(population_snapshot)

            population_snapshot = Snapshot(
                generation_idx=generation_idx,
                stagnant_gens=stagnant_gens,
                population=population,
                best_individual=best_individual,
                avg_fitness=self._get_population_avg_fitness(population)
            )
