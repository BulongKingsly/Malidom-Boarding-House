import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'filter',
  standalone: true
})
export class FilterPipe implements PipeTransform {
  transform(items: any[], fieldName: string, value: any): any[] {
    if (!items) return items;
    if (!value) return items;
    return items.filter(item => item[fieldName] === value);
  }
}
