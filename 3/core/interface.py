from abc import ABC, abstractmethod
from typing import Tuple, List

from shared.dataclasses import Individual, Snapshot
from shared.types import TChromosome


class GeneticAlgorithmStrategy(ABC):

    @abstractmethod
    def run(self, initial_data: List[TChromosome] | Snapshot, extra_terminations: List[TerminationStrategy] | None = None) -> Tuple[Individual, List[Snapshot]]:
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


class ElitismStrategy(ABC):

    @abstractmethod
    def select_elites(self, population_snapshot: Snapshot) -> List[Individual]:
        """Выбирает элитных особей из поколения и возвращает их."""
        pass


class TerminationStrategy(ABC):

    @abstractmethod
    def should_terminate(self, population_snapshot: Snapshot) -> bool:
        """Определяет, следует ли остановить алгоритм."""
        pass

    @abstractmethod
    def get_termination_text(self, population_snapshot: Snapshot) -> str:
        """Возвращает текст, который нужно вывести при остановке."""
        pass
