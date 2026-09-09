from abc import ABC, abstractmethod
from typing import Tuple, List
from dataclasses import dataclass


@dataclass
class Snapshot:
    """Хранит состояние популяции в определённом поколении."""
    generation: int
    x_values: List[float]
    y_values: List[float]


class GeneticAlgorithm(ABC):
    """Организует выполнение генетического алгоритма."""

    @abstractmethod
    def run(self) -> Tuple[List[int], float, List[Snapshot]]:
        """Выполняет генетический алгоритм и возвращает результат работы."""
