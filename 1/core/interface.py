from abc import ABC, abstractmethod
from typing import Tuple, List, Generic

from shared.fitness_fn_args import FitnessFnArgs
from shared.snapshot import Snapshot


class BinaryGeneticAlgorithmStrategy(ABC, Generic[FitnessFnArgs]):
    """Организует выполнение генетического алгоритма."""

    @abstractmethod
    def run(self) -> Tuple[List[int], float, List[Snapshot[FitnessFnArgs]]]:
        pass


class BinaryDecoderStrategy(ABC, Generic[FitnessFnArgs]):
    """Преобразует битовую строку в вещественное число или в список вещественных чисел в заданных границах."""
    chrom_len: int

    @abstractmethod
    def decode(self, chromosome: List[int]) -> FitnessFnArgs:
        pass


class CrossoverStrategy(ABC):
    """Скрещивает двух родителей и возвращает двух потомков."""

    @abstractmethod
    def crossover(self, parent1: List[int], parent2: List[int]) -> Tuple[List[int], List[int]]:
        pass


class MutationStrategy(ABC):
    """Мутирует хромосому и возвращает новую."""

    @abstractmethod
    def mutate(self, chromosome: List[int]) -> List[int]:
        pass


class SelectionStrategy(ABC):
    """Выбирает одну особь из популяции."""

    @abstractmethod
    def select(self, population: List[List[int]], fitnesses: List[float]) -> List[int]:
        pass
