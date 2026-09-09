from abc import ABC, abstractmethod
from typing import List, Tuple


class CrossoverStrategy(ABC):
    @abstractmethod
    def crossover(self, parent1: List[int], parent2: List[int]) -> Tuple[List[int], List[int]]:
        """Скрещивает двух родителей и возвращает двух потомков."""
