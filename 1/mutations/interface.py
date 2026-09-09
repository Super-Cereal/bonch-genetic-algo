from abc import ABC, abstractmethod
from typing import List


class MutationStrategy(ABC):
    @abstractmethod
    def mutate(self, chromosome: List[int]) -> List[int]:
        """Мутирует хромосому и возвращает новую."""
