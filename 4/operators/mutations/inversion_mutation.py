import random

from core.interface import MutationStrategy


class InversionMutation(MutationStrategy):
    """Мутация инверсией (сегментный 2-opt) для перестановок.

    С вероятностью mutation_rate выбирает два случайных положения и
    переставляет с ними порядок сегмента между ними. Результат —
    валидная перестановка.
    """

    def __init__(self, mutation_rate: float):
        self.mutation_rate = mutation_rate

    def clone(self):
        return InversionMutation(self.mutation_rate)

    def mutate(self, chromosome):
        if random.random() < self.mutation_rate and len(chromosome) >= 2:
            i, j = sorted(random.sample(range(len(chromosome)), 2))

            result = chromosome[:]
            result[i:j + 1] = reversed(result[i:j + 1])
            return result

        return chromosome
