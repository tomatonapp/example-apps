Clover Hour is a tomaton for 1 to 5 actors. A meadow of nine flowers, a bee for each actor, and twelve scenes to carry home as much nectar as you can.

## The meadow

![The meadow: nine flowers in three rows of three, some open and some closed, with four dots under each, and a bee on two of them](images/meadow.png)

- Nine flowers stand in **three rows of three**. Each is of **size 1, 2 or 3**: the bigger, the more nectar.
- Every flower **opens and closes on a schedule** that anyone can read: it is open in **2 scenes out of every 4**. The **four dots** under a flower are the scene now and the three after it, filled when the flower is open.
- Each bee starts on a flower of its own, dealt at random.

![One flower over four scenes: open, open, closed, closed](images/schedule.png)

## A scene

In each scene every actor sends one action **at once**, without seeing what the others send: **the flower their bee flies to**.

- A bee may fly to any flower **at most two steps** from where it is, counted along the rows and the columns, or **stay** where it is.
- A flower **too far** is still your action, but your bee stays where it is for the scene.
- Then the bees fly, and the nectar is shared.

## The nectar

![Two bees on one open flower, drops of nectar going to each of them](images/share.png)

- An **open** flower that a bee reached gives nectar by its size: **3, 5 or 7**. A closed flower gives nothing.
- The nectar is **split evenly** among the bees on the flower. A bee alone gets it all.
- What does not split evenly goes **one drop each to bees drawn at random**, a new draw every scene.

## Pollen

![A small flower, a bee above it, an arrow to a big flower](images/growth.png)

- Every flower a bee visits is **pollinated**, whether it was open or closed.
- Once the next scene is over, a pollinated flower **blooms one size bigger**, up to size 3.

## The end

- After **12 scenes** the session is over.
- Each actor's result is **the nectar their bee carried home**. The most nectar is the best.
