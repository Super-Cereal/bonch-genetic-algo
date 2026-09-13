from abc import ABC, abstractmethod
from typing import Tuple, List

from shared.dataclasses import Individual, Snapshot
from shared.types import TChromosome


class GeneticAlgorithmStrategy(ABC):

    @abstractmethod
    def run(self, initial_chromosomes: List[TChromosome]) -> Tuple[Individual, List[Snapshot]]:
        """Организует выполнение генетического алгоритма."""
        pass


class CrossoverStrategy(ABC):

    @abstractmethod
    def crossover(self, chromosome1: TChromosome, chromosome2: TChromosome) -> Tuple[TChromosome, TChromosome]:
        """Скрещивает двух родителей и возвращает двух потомков."""
        pass


class MutationStrategy(ABC):

    @abstractmethod
    def mutate(self, chromosome: TChromosome) -> TChromosome:
        """Мутирует хромосому и возвращает новую."""
        pass


class SelectionStrategy(ABC):

    @abstractmethod
    def select(self, population: List[Individual]) -> Individual:
        """Выбирает одну особь из популяции."""
        pass


class LocalSearchStrategy(ABC):
    """Локальный поиск: улучшает особь и возвращает улучшенную."""

    @abstractmethod
    def improve(self, chromosome: TChromosome) -> TChromosome:
        pass
