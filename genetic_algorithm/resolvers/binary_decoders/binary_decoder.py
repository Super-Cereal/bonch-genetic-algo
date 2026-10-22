from typing import Tuple

import numpy as np

from shared.types import TChromosome


class BinaryDecoder():
    """Преобразует битовую строку в вещественное число в заданных границах."""

    def __init__(self, borders: Tuple[float, float]):
        self.borders = borders

    def decode_many(self, chromosomes) -> np.ndarray:
        bits = np.atleast_2d(np.asarray(chromosomes, dtype=np.int64))
        length = bits.shape[1]
        weights = 1 << np.arange(length - 1, -1, -1, dtype=np.int64)
        raw = bits @ weights

        left, right = self.borders
        return left + (raw / 2 ** length) * (right - left)

    def decode(self, chromosome: TChromosome) -> float:
        return float(self.decode_many(chromosome)[0])
