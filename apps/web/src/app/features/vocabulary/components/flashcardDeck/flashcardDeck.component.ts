import { Component, OnInit, computed, input, output, signal } from '@angular/core';
import { VocabWord } from '../../vocabulary.service';
import { FlashcardComponent } from '../flashcard/flashcard.component';
import { EmptyStateComponent } from '../../../../shared/components/emptyState/emptyState.component';

export interface Rated {
  id: number;
  knew: boolean;
}

@Component({
  selector: 'app-flashcard-deck',
  standalone: true,
  imports: [FlashcardComponent, EmptyStateComponent],
  templateUrl: './flashcardDeck.component.html',
  styleUrl: './flashcardDeck.component.css',
})
export class FlashcardDeckComponent implements OnInit {
  words = input<VocabWord[]>([]);
  rated = output<Rated>();

  queue = signal<VocabWord[]>([]);
  index = signal(0);
  flipped = signal(false);
  knownCount = signal(0);
  missedCount = signal(0);

  current = computed(() => this.queue()[this.index()] ?? null);
  done = computed(() => this.queue().length > 0 && this.index() >= this.queue().length);

  ngOnInit(): void {
    this.start();
  }

  start(): void {
    const pending = this.words()
      .filter((w) => w.mastery !== 'mastered')
      .sort(() => Math.random() - 0.5);

    this.queue.set(pending);
    this.index.set(0);
    this.flipped.set(false);
    this.knownCount.set(0);
    this.missedCount.set(0);
  }

  answer(knew: boolean): void {
    const word = this.current();
    if (!word) return;

    this.rated.emit({ id: word.id, knew });
    if (knew) {
      this.knownCount.update((count) => count + 1);
    } else {
      this.missedCount.update((count) => count + 1);
    }
    this.flipped.set(false);
    this.index.update((i) => i + 1);
  }
}
