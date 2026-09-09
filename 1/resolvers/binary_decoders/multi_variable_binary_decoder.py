from typing import List, Tuple

from core.interface import BinaryDecoderStrategy


class MultiVariableBinaryDecoder(BinaryDecoderStrategy[List[float]]):

    def __init__(self, chrom_len: int, borders: List[Tuple[float, float]], variables_count: int):
        """
        chrom_len – общая длина хромосомы (сумма длин сегментов для каждой переменной)
        borders – список пар (min, max) для каждой переменной
        variables_count – количество переменных
        """
        self.chrom_len = chrom_len
        self.borders = borders

        self.variables_count = variables_count
        # каждой переменной даем равную длину соответствующего сегмента
        self.segment_len = chrom_len // variables_count

    def decode(self, chromosome):
        variables: List[float] = []

        for i in range(self.variables_count):
            segment = chromosome[(i * self.segment_len):
                                 ((i + 1) * self.segment_len)]

            int_val = int(''.join(map(str, segment)), 2)
            left, right = self.borders[i]

            variable = left + (int_val / 2**self.segment_len) * (right - left)
            variables.append(variable)

        return variables
