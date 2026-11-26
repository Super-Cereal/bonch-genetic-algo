import { createFileRoute } from '@tanstack/react-router'
import { TimetablingPage } from '#/modules/timetabling/presentation/timetabling-page'

export const Route = createFileRoute('/')({ component: TimetablingPage })
