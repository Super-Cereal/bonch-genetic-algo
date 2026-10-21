from typing import List, Tuple

import numpy as np

from shared.types import TChromosome


class MultiVariableBinaryDecoder():

    def __init__(self, borders: List[Tuple[float, float]], variables_count: int):
        """
        borders – список пар (min, max) для каждой переменной
        variables_count – количество переменных
        """
        self.borders = borders
        self.variables_count = variables_count

        self._left = np.array([border[0] for border in borders], dtype=float)
        self._right = np.array([border[1] for border in borders], dtype=float)

    def decode_many(self, chromosomes) -> np.ndarray:
        bits = np.atleast_2d(np.asarray(chromosomes, dtype=np.int64))
        segment_len = bits.shape[1] // self.variables_count
        bits = bits[:, :self.variables_count * segment_len]
        segments = bits.reshape(len(bits), self.variables_count, segment_len)

        weights = 1 << np.arange(segment_len - 1, -1, -1, dtype=np.int64)
        raw = segments @ weights

        return self._left + (raw / 2 ** segment_len) * (self._right - self._left)

    def decode(self, chromosome: TChromosome) -> np.ndarray:
        return self.decode_many(chromosome)[0]
