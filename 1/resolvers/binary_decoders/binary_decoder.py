from typing import Tuple, List

from core.interface import BinaryDecoderStrategy


class BinaryDecoder(BinaryDecoderStrategy[float]):
    """Преобразует битовую строку в вещественное число в заданных границах."""

    def __init__(self, chrom_len: int, borders: Tuple[float, float]):
        self.chrom_len = chrom_len
        self.borders = borders

    def decode(self, chromosome: List[int]) -> float:
        obj = int(''.join(map(str, chromosome)), 2)
        return self.borders[0] + (obj / 2 ** self.chrom_len) * (self.borders[1] - self.borders[0])
