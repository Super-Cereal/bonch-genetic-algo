from typing import List, Tuple


class MultiVariableBinaryDecoder():

    def __init__(self, borders: List[Tuple[float, float]], variables_count: int):
        """
        borders – список пар (min, max) для каждой переменной
        variables_count – количество переменных
        """
        self.borders = borders

        self.variables_count = variables_count

    def decode(self, chromosome: List[int]) -> List[float]:
        segment_len = len(chromosome) // self.variables_count
        variables: List[float] = []

        for i in range(self.variables_count):
            segment = chromosome[(i * segment_len):
                                 ((i + 1) * segment_len)]

            int_val = int(''.join(map(str, segment)), 2)
            left, right = self.borders[i]

            variable = left + (int_val / 2**segment_len) * (right - left)
            variables.append(variable)

        return variables
