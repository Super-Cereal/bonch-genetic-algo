from abc import ABC, abstractmethod
from typing import List


class DecoderStrategy(ABC):
    chrom_len: int

    @abstractmethod
    def decode(self, chromosome: List[int]) -> float:
        """Мутирует хромосому и возвращает новую."""
