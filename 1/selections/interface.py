from abc import ABC, abstractmethod
from typing import List


class SelectionStrategy(ABC):
    @abstractmethod
    def select(self, population: List[List[int]], fitnesses: List[float]) -> List[int]:
        """Выбирает одну особь из популяции."""
