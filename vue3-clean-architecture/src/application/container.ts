import type { InjectionKey } from 'vue'

import type { Member } from '@/domain/entities/member'
import type { BorrowBook } from '@/domain/usecases/borrow-book'
import type { ReturnBook } from '@/domain/usecases/return-book'
import type { ListCatalogue } from '@/domain/usecases/list-catalogue'
import type { ListMemberLoans } from '@/domain/usecases/list-member-loans'

/** The use cases and session state the presentation layer is allowed to see. */
export interface Container {
  borrowBook: BorrowBook
  returnBook: ReturnBook
  listCatalogue: ListCatalogue
  listMemberLoans: ListMemberLoans
  currentMember: Member
}

/** Provided once by the composition root (main.ts), injected by the store. */
export const containerKey: InjectionKey<Container> = Symbol('container')
