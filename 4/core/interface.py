from abc import ABC, abstractmethod
from typing import List, Tuple

import numpy as np

from shared.dataclasses import Population, Snapshot
from shared.types import TChromosome


class CrossoverStrategy(ABC):

    @abstractmethod
    def crossover(self, chromosome1: TChromosome, chromosome2: TChromosome) -> Tuple[TChromosome, TChromosome]:
        """Скрещивает двух родителей и возвращает двух потомков."""
        pass

    def crossover_many(self,
                       chromosomes1: np.ndarray,
                       chromosomes2: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """Скрещивает пакет пар родителей за один вызов.

        По умолчанию сводится к повторным вызовам crossover; стратегии,
        которые умеют скрещивать векторно, переопределяют метод.
        """
        children1: List[TChromosome] = []
        children2: List[TChromosome] = []
        for chromosome1, chromosome2 in zip(chromosomes1, chromosomes2):
            child1, child2 = self.crossover(chromosome1, chromosome2)
            children1.append(child1)
            children2.append(child2)
        return np.asarray(children1), np.asarray(children2)

    @abstractmethod
    def clone(self) -> "CrossoverStrategy":
        """Возвращает копию стратегии с теми же параметрами и сброшенным состоянием (паттерн Prototype)."""
        pass


class MutationStrategy(ABC):

    @abstractmethod
    def mutate(self, chromosome: TChromosome) -> TChromosome:
        """Мутирует хромосому и возвращает новую."""
        pass

    def mutate_many(self, chromosomes: np.ndarray) -> np.ndarray:
        """Мутирует пакет хромосом за один вызов.

        По умолчанию сводится к повторным вызовам mutate; стратегии,
        которые умеют мутировать векторно, переопределяют метод.
        """
        return np.asarray([self.mutate(chromosome) for chromosome in chromosomes])

    @abstractmethod
    def clone(self) -> "MutationStrategy":
        """Возвращает копию стратегии с теми же параметрами и сброшенным состоянием (паттерн Prototype)."""
        pass


class SelectionStrategy(ABC):

    @abstractmethod
    def select(self, population: Population) -> int:
        """Выбирает одну особь и возвращает её индекс в популяции."""
        pass

    def select_many(self, population: Population, count: int) -> np.ndarray:
        """Выбирает count особей и возвращает их индексы.

        По умолчанию сводится к повторным вызовам select; стратегии,
        которые умеют выбирать векторно, переопределяют метод.
        """
        return np.fromiter(
            (self.select(population) for _ in range(count)),
            dtype=np.intp, count=count)

    @abstractmethod
    def clone(self) -> "SelectionStrategy":
        """Возвращает копию стратегии с теми же параметрами и сброшенным состоянием (паттерн Prototype)."""
        pass


class ElitismStrategy(ABC):

    @abstractmethod
    def select_elites(self, population: Population) -> np.ndarray:
        """Выбирает элитных особей и возвращает их индексы в популяции."""
        pass

    @abstractmethod
    def clone(self) -> "ElitismStrategy":
        """Возвращает копию стратегии с теми же параметрами и сброшенным состоянием (паттерн Prototype)."""
        pass


class TerminationStrategy(ABC):

    @abstractmethod
    def should_terminate(self, population_snapshot: Snapshot) -> bool:
        """Определяет, следует ли остановить алгоритм."""
        pass

    @abstractmethod
    def get_termination_text(self, population_snapshot: Snapshot) -> str | None:
        """Возвращает текст, который нужно вывести при остановке."""
        pass

    @abstractmethod
    def clone(self) -> "TerminationStrategy":
        """Возвращает копию стратегии с теми же параметрами и сброшенным состоянием (паттерн Prototype)."""
        pass


class IslandTerminationStrategy(ABC):

    @abstractmethod
    def should_terminate(self, snapshots: List[Snapshot], step_idx: int) -> bool:
        """Определяет, следует ли остановить островную модель после шага миграции."""
        pass

    @abstractmethod
    def get_termination_text(self, snapshots: List[Snapshot], step_idx: int) -> str | None:
        """Возвращает текст, который нужно вывести при остановке островной модели."""
        pass


class MigrationStrategy(ABC):

    @abstractmethod
    def migration(self, snapshots: List[Snapshot]) -> List[Snapshot]:
        """Производит миграцию между островами."""
        pass
