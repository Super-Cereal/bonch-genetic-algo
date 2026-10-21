import numpy as np

from core.interface import MutationStrategy


class InversionMutation(MutationStrategy):
    """Мутация инверсией (сегментный 2-opt) для перестановок.

    С вероятностью mutation_rate выбирает два случайных положения и
    переставляет с ними порядок сегмента между ними. Результат —
    валидная перестановка.

    Пакет хромосом мутирует векторно: разрезы выбираются по строке,
    инверсия сегмента выполняется одним gather по матрице индексов.
    """

    def __init__(self, mutation_rate: float):
        self.mutation_rate = mutation_rate

    def clone(self):
        return InversionMutation(self.mutation_rate)

    def mutate(self, chromosome):
        return self.mutate_many(np.asarray([chromosome]))[0]

    def mutate_many(self, chromosomes: np.ndarray):
        chromosomes = np.atleast_2d(np.asarray(chromosomes))
        count, size = chromosomes.shape

        if size < 2:
            return chromosomes.copy()

        mutated = np.random.random(count) < self.mutation_rate
        result = chromosomes.copy()
        if not mutated.any():
            return result

        selected = chromosomes[mutated]
        positions = np.arange(size)
        cut1 = np.random.randint(0, size - 1, len(selected))
        cut2 = np.random.randint(cut1 + 1, size, len(selected))

        in_segment = (positions[None, :] >= cut1[:, None]) & \
                     (positions[None, :] <= cut2[:, None])
        indexes = np.broadcast_to(positions, selected.shape).copy()
        indexes[in_segment] = (cut1[:, None] + cut2[:, None] -
                               positions[None, :])[in_segment]

        result[mutated] = np.take_along_axis(selected, indexes, axis=1)
        return result
