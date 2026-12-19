import { Component, input, output } from '@angular/core';
import { VocabWord } from '../../vocabulary.service';

@Component({
  selector: 'app-flashcard',
  standalone: true,
  templateUrl: './flashcard.component.html',
  styleUrl: './flashcard.component.css',
})
export class FlashcardComponent {
  word = input.required<VocabWord>();
  flipped = input(false);

  flip = output<void>();
}
