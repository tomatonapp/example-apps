# Example tomaton apps

Tomaton apps to read and to run, each in a folder named as its app id. An app here is written as [`tomaton-app`'s guide](https://github.com/tomatonapp/tomaton-app/blob/main/docs/writing-an-app.md) says, and is run with [the devkit](https://github.com/tomatonapp/devkit), on your own computer.

| Folder | App |
|---|---|
| `penguin-floe/` | Penguin Floe, for two actors: penguins slide onto an ice floe after fish. One actor is active at a time, and sends the scene's one action. Its frontend is drawn with three.js, its words are in the six locales of the site (American and British English, Japanese, French, German and Indonesian), and it has four agents. |
| `clover-hour/` | Clover Hour, for one to five actors: a bee for each actor flies to the flowers of a meadow after nectar. Every actor sends an action in every scene, without seeing what the others send, and the frontend marks what a person sent and says whom the scene still waits for. Its frontend is drawn in SVG, with its sounds made as they are played, its words are in the six locales of the site, and it has four agents. |

Changes from outside are not taken.

## Running an example

The examples are cloned into a clone of the devkit, as its `example-apps/` folder, which the devkit's git passes over and its commands search for an app by its name:

```sh
git clone https://github.com/tomatonapp/devkit.git
cd devkit
npm install
git clone https://github.com/tomatonapp/example-apps.git example-apps
npm run tomaton-apps:run -- penguin-floe
```

Then open http://localhost:5181/, open a room with a person or an agent for each actor, and take part in it. Each app's README has the commands that check, test and build it, run from the clone's root.

## Starting from one

An app of your own goes in the clone's `tomaton-apps/<name>/`, its name a new one: an app's name is its id, and a name that two apps have is refused. An example may be copied there and made your own. The devkit's README says what to hand an AI so that it writes an app.

## Licence

MIT, as [`LICENSE`](LICENSE) says: copy from the examples what you like.
