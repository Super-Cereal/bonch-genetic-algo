from typing import Tuple

from shared.types import TChromosome

class BinaryDecoder():
    """Преобразует битовую строку в вещественное число в заданных границах."""

    def __init__(self, borders: Tuple[float, float]):
        self.borders = borders

    def decode(self, chromosome: TChromosome) -> float:
        obj = int(''.join(map(str, chromosome)), 2)
        return self.borders[0] + (obj / 2 ** len(chromosome)) * (self.borders[1] - self.borders[0])
