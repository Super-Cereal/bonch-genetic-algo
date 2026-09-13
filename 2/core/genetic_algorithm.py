from typing import Callable, List


from core.interface import \
    GeneticAlgorithmStrategy, SelectionStrategy, \
    CrossoverStrategy, MutationStrategy, \
    ElitismStrategy, TerminationStrategy
from shared.dataclasses import Individual, Snapshot
from shared.types import TChromosome, TFitnessFnResult


class GeneticAlgorithm(GeneticAlgorithmStrategy):
    def __init__(self,
                 fitness: Callable[[TChromosome], TFitnessFnResult],
                 selection: SelectionStrategy,
                 crossover: CrossoverStrategy,
                 mutation: MutationStrategy,
                 elitism: ElitismStrategy,
                 terminationList: List[TerminationStrategy],
                 snapshot_interval: int):
        self._fitness = fitness
        self._selection = selection
        self._crossover = crossover
        self._mutation = mutation
        self._elitism = elitism
        self._terminationList = terminationList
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

    def run(self, initial_chromosomes):
        population = self._form_population(initial_chromosomes)
        best_individual = population[0]
        stagnant_gens = 0
        generation_idx = 0

        snapshots: List[Snapshot] = []

        while True:
            population_best_individual = self._get_population_best_individual(
                population)
            population_avg_fitness = self._get_population_avg_fitness(
                population)

            # Обновление лучшего решения
            if population_best_individual.fitness > best_individual.fitness:
                best_individual = population_best_individual
                stagnant_gens = 0
            else:
                stagnant_gens += 1

            population_snapshot = Snapshot(
                generation_idx=generation_idx,
                best_individual=best_individual,
                population=population,
                population_avg_fitness=population_avg_fitness,
                stagnant_gens=stagnant_gens)

            # Сохраняем снапшот, если время пришло
            if generation_idx % self._snapshot_interval == 0:
                snapshots.append(population_snapshot)

            # Проверка условия остановки:
            for termination in self._terminationList:
                if termination.should_terminate(population_snapshot):
                    snapshots.append(population_snapshot)
                    print(termination.get_termination_text(population_snapshot))
                    return best_individual, snapshots

            population = self._form_next_population(population_snapshot)
            generation_idx += 1
