'use client'

interface TreeLike {
  children: this[]
}

interface Props<T extends TreeLike> {
  data: T
}

const Tree = <T extends TreeLike,>(props: Props<T>) => {




}
